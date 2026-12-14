'use strict';
const { app, BrowserWindow, ipcMain, Tray, Menu, shell, safeStorage, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Engine } = require('./src/engine');
const { spawn } = require('child_process');
const { winfspInstalled } = require('./src/mount');

const YT_URL = 'https://www.youtube.com/@xerifetech';

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// Versão portátil: guarda tudo ao lado do .exe
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
// Reprise des données des anciens noms (SkyCloud, Xerife TeleDisco) : on ne perd
// ni la connexion Telegram ni l'index après le renommage en CloudSky.
try {
  const appData = app.getPath('appData');
  const novo = app.getPath('userData');
  const antigos = portableDir ? [] : [
    path.join(appData, 'SkyCloud'), path.join(appData, 'skycloud'),
    path.join(appData, 'Xerife TeleDisco'), path.join(appData, 'xerife-teledisco'),
  ];
  for (const antigo of antigos) {
    if (antigo === novo || !fs.existsSync(antigo)) continue;
    if (fs.existsSync(path.join(novo, 'dados', 'config.json'))) continue;
    fs.mkdirSync(novo, { recursive: true });
    fs.cpSync(antigo, novo, {
      recursive: true, force: false, errorOnExist: false,
      filter: (src) => !/[\\/](cache|previas|temp)([\\/]|$)/i.test(src),
    });
    break;
  }
} catch {}
const dataDir = portableDir ? path.join(portableDir, 'CloudSky-dados') : path.join(app.getPath('userData'), 'dados');
// Migration du dossier portable des anciens noms.
if (portableDir) {
  try {
    for (const nome of ['CloudSky-dados', 'TeleDisco-dados']) {
      const antigo = path.join(portableDir, nome);
      if (!fs.existsSync(dataDir) && fs.existsSync(antigo)) { fs.renameSync(antigo, dataDir); break; }
    }
  } catch {}
}
fs.mkdirSync(dataDir, { recursive: true });
const configFile = path.join(dataDir, 'config.json');
const rclonePath = app.isPackaged ? path.join(process.resourcesPath, 'vendor', 'rclone.exe') : path.join(__dirname, 'vendor', 'rclone.exe');
const iconPath = path.join(__dirname, 'assets', 'icon.ico');
const winfspMsi = app.isPackaged ? path.join(process.resourcesPath, 'vendor', 'winfsp.msi') : path.join(__dirname, 'vendor', 'winfsp.msi');

// ---------- Démarrage automatique avec Windows ----------
// Activé à la demande (case dans Options ou menu de la zone de notification).
// On enregistre l'exécutable réel (installé ou portable) avec --oculto pour
// démarrer réduit dans la zone de notification. Hors version installée/portable
// (mode développement), l'option est désactivée pour ne pas enregistrer Electron.
const autoStartDisponivel = () => app.isPackaged || !!process.env.PORTABLE_EXECUTABLE_FILE;
const autoStartOpcoes = () => ({ path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: ['--oculto'] });
function autoStartAtivo() {
  if (!autoStartDisponivel()) return false;
  try { return !!app.getLoginItemSettings(autoStartOpcoes()).openAtLogin; } catch { return false; }
}
function definirAutoStart(ligado) {
  if (!autoStartDisponivel()) throw new Error('Le démarrage automatique n\'est disponible que dans la version installée ou portable.');
  const o = autoStartOpcoes();
  app.setLoginItemSettings({ openAtLogin: !!ligado, ...o });
  if (!!ligado !== autoStartAtivo()) throw new Error('Windows n\'a pas pu enregistrer le démarrage automatique.');
  return !!ligado;
}

// ---------- Config com segredos cifrados (safeStorage / DPAPI do Windows) ----------
// Login salvo à prova de falhas:
//  - segredos cifrados pelo Windows (DPAPI, só este usuário deste PC abre);
//  - se o DPAPI não estiver disponível, cifra com uma chave local (AES-256-GCM) em vez de texto puro;
//  - se a decifragem falhar uma vez, o valor original é mantido no arquivo (o login não se perde);
//  - cópia de segurança (config.json.bak) usada se o config.json corromper (ex.: queda de energia).
const SECRET_KEYS = ['apiHash', 'session', 'chaveCifra'];
const naoLidos = {}; // segredos que não consegui decifrar: preservados como estavam
// Registro em arquivo (dados\registro.log) — ajuda a entender problemas sem precisar de console.
const arqRegistro = path.join(dataDir, 'registro.log');
function registrar(line) {
  try {
    const st = fs.statSync(arqRegistro);
    if (st.size > 1024 * 1024) fs.renameSync(arqRegistro, arqRegistro + '.1');
  } catch {}
  try { fs.appendFileSync(arqRegistro, line + '\r\n'); } catch {}
}

function chaveLocal() {
  const p = path.join(dataDir, 'chave-local.bin');
  try { const k = fs.readFileSync(p); if (k.length === 32) return k; } catch {}
  const k = crypto.randomBytes(32);
  fs.writeFileSync(p, k);
  return k;
}
function cifrarSegredo(v) {
  if (safeStorage.isEncryptionAvailable()) return safeStorage.encryptString(v).toString('base64');
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chaveLocal(), iv);
  const d = Buffer.concat([c.update(v, 'utf8'), c.final()]);
  return 'l1:' + Buffer.concat([iv, c.getAuthTag(), d]).toString('base64');
}
function decifrarSegredo(enc) {
  if (enc.startsWith('l1:')) {
    const b = Buffer.from(enc.slice(3), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', chaveLocal(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  }
  return safeStorage.decryptString(Buffer.from(enc, 'base64'));
}

function lerArquivoConfig() {
  for (const f of [configFile, configFile + '.bak']) {
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (f !== configFile) registrar('config.json illisible : utilisation de la copie de sauvegarde'); return j; }
    catch (e) { if (e.code !== 'ENOENT') registrar(`${path.basename(f)} illisible : ${e.message}`); }
  }
  return {};
}

function loadConfig() {
  const raw = lerArquivoConfig();
  const cfg = { ...raw };
  registrar(`--- Iniciando v${app.getVersion()} (${app.isPackaged ? 'instalado' : 'dev'}) dados=${dataDir} cifra=${safeStorage.isEncryptionAvailable()}`);
  for (const k of SECRET_KEYS) {
    if (raw[k + 'Enc']) {
      try { cfg[k] = decifrarSegredo(raw[k + 'Enc']); registrar(`${k}: lido (${cfg[k].length})`); }
      catch (e) { cfg[k] = ''; naoLidos[k] = raw[k + 'Enc']; registrar(`${k}: déchiffrement impossible (conservé dans le fichier) : ${e.message}`); }
      delete cfg[k + 'Enc'];
    } else if (raw[k]) registrar(`${k}: en clair (sera chiffré)`);
  }
  return cfg;
}
function saveConfig(cfg) {
  const out = { ...cfg };
  for (const k of SECRET_KEYS) {
    if (out[k]) { out[k + 'Enc'] = cifrarSegredo(out[k]); delete naoLidos[k]; }
    else if (naoLidos[k]) out[k + 'Enc'] = naoLidos[k]; // n'efface pas ce qui n'a pas pu être lu
    delete out[k];
  }
  const txt = JSON.stringify(out, null, 2);
  const tmp = configFile + '.tmp';
  fs.writeFileSync(tmp, txt);
  fs.renameSync(tmp, configFile);
  try { fs.writeFileSync(configFile + '.bak', txt); } catch {}
}

let win = null;
let tray = null;
let engine = null;
let quitting = false;
let config = {};

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

function createWindow() {
  win = new BrowserWindow({
    width: 1040, height: 700, minWidth: 760, minHeight: 540,
    backgroundColor: '#050b16',
    title: 'CloudSky',
    icon: iconPath,
    autoHideMenuBar: true,
    show: !process.argv.includes('--oculto'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), process.env.CLOUDSKY_TELA && !app.isPackaged ? { query: { tela: process.env.CLOUDSKY_TELA } } : undefined);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (!app.isPackaged) { // erreurs de l'interface visibles en mode développement
    win.webContents.on('console-message', (...args) => {
      const d = args[1] && typeof args[1] === 'object'
        ? args[1]
        : { level: args[1], message: args[2], lineNumber: args[3], sourceId: args[4] };
      if (d.level === 'error' || d.level === 3) console.error('Interface :', d.message, d.sourceId ? `${d.sourceId}:${d.lineNumber}` : '');
    });
  }
  const shot = process.env.CLOUDSKY_SHOT || process.env.TELEDISCO_SHOT;
  if (shot && !app.isPackaged) { // teste: salva print da janela e fecha
    win.webContents.on('did-finish-load', () => {
      const tela = process.env.CLOUDSKY_TELA;
      const tentar = async (n) => {
        try { win.show(); win.focus(); await new Promise((r) => setTimeout(r, 1200)); fs.writeFileSync(shot, (await win.webContents.capturePage()).toPNG()); quitting = true; app.exit(0); }
        catch (e) { if (n > 0) setTimeout(() => tentar(n - 1), 1200); else { console.error('Capture impossible :', e.message); quitting = true; app.exit(1); } }
      };
      if (process.env.CLOUDSKY_DOM) {
        setTimeout(async () => {
          try {
            const r = await win.webContents.executeJavaScript(`(() => {
              const vis = (el) => !!el && !el.closest('.oculto') && getComputedStyle(el).display !== 'none';
              const alvo = document.querySelector('.tela:not(.oculto)');
              const navs = [...document.querySelectorAll('.nav.on, .nav.ativo')].map((x) => x.textContent.trim());
              let globais;
              try { globais = { render: typeof render, estado: typeof estado, mostrar: typeof mostrar, carregarBackup: typeof carregarBackup, telaAtual: typeof telaAtual }; } catch (e) { globais = 'erreur: ' + e.message; }
              return { tela: alvo && alvo.id, texto: alvo && alvo.innerText.slice(0, 1200), navAtiva: navs, navVisivel: vis(document.querySelector('nav')), globais };
            })()`);
            console.log('DOM:', JSON.stringify(r, null, 2));
          } catch (e) { console.error('DOM erreur:', e.message); }
        }, tela ? 3200 : 2000);
      }
      setTimeout(() => tentar(3), tela ? 3500 : 2500);
    });
  }
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!config.trayHintShown && tray) {
      tray.displayBalloon({ title: 'CloudSky', content: 'Toujours actif ici dans la zone de notification. L\'unité reste montée.', iconType: 'info' });
      config.trayHintShown = true; saveConfig(config);
    }
    if (!config.ytOpened) { config.ytOpened = true; saveConfig(config); shell.openExternal(YT_URL); }
  });
}

function updateTray(state) {
  if (!tray) return;
  const m = state && state.mounted;
  tray.setToolTip(m ? `CloudSky — unité ${m.letter}: montée` : 'CloudSky');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Ouvrir CloudSky', click: () => { win.show(); win.focus(); } },
    m ? { label: `Ouvrir l'unité ${m.letter}:`, click: () => shell.openPath(`${m.letter}:\\`) } : { label: 'Monter l\'unité', enabled: state && state.status === 'conectado', click: () => doMount() },
    m ? { label: 'Démonter', click: () => engine.unmount() } : { type: 'separator' },
    { type: 'separator' },
    {
      label: 'Démarrer avec Windows',
      type: 'checkbox',
      checked: autoStartAtivo(),
      enabled: autoStartDisponivel(),
      click: (item) => {
        try {
          definirAutoStart(item.checked);
          engine.log(item.checked ? 'Démarrage automatique avec Windows activé.' : 'Démarrage automatique avec Windows désactivé.');
        } catch (e) {
          engine.log('Démarrage automatique :', e.message);
        }
        updateTray(engine.state());
      },
    },
    { type: 'separator' },
    { label: 'Quitter', click: () => quitApp() },
  ]));
}

// ---------- WinFsp (vem junto no app): sem ele a unidade fica limitada a arquivos de 50 MB ----------
let instalandoWinfsp = null;
function instalarWinfsp() {
  if (winfspInstalled()) return Promise.resolve(true);
  if (!fs.existsSync(winfspMsi)) return Promise.resolve(false);
  if (instalandoWinfsp) return instalandoWinfsp;
  engine.log('Installation de WinFsp (composant de l\'unité). Confirmez l\'autorisation de Windows…');
  instalandoWinfsp = new Promise((resolve) => {
    const p = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'msiexec.exe'), ['/i', winfspMsi, '/passive', '/norestart'], { windowsHide: false });
    p.on('error', () => resolve(-1));
    p.on('exit', (code) => resolve(code));
  }).then((code) => {
    const ok = winfspInstalled();
    engine.log(ok ? 'WinFsp installé : unité sans limite de taille.' : `WinFsp n'a pas été installé (code ${code}). L'unité fonctionnera en mode limité.`);
    instalandoWinfsp = null;
    engine._emit();
    return ok;
  });
  return instalandoWinfsp;
}

async function doMount(letter) {
  if (engine.mounter.letter) return engine.state();
  // primeira montagem sem WinFsp: instala sozinho (uma vez; depois só pelo botão)
  if (!winfspInstalled() && !config.winfspPerguntado) {
    config.winfspPerguntado = true; saveConfig(config);
    await instalarWinfsp();
  }
  try { return await engine.mount(letter); }
  catch (e) { engine.log('Erreur de montage :', e.message); throw e; }
}

async function quitApp() {
  const busy = engine && engine.server && [...engine.server.active.values()].some((a) => a.type === 'enviando' || a.type === 'recebendo');
  if (busy) {
    const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Attendre', 'Quitter quand même'], defaultId: 0, cancelId: 0, title: 'Envoi en cours', message: 'Des fichiers sont en cours d\'envoi vers Telegram. Si vous quittez, ces copies seront interrompues et Windows signalera qu\'elles sont incomplètes : il suffira de les recopier plus tard.' });
    if (r.response === 0) return;
  }
  quitting = true;
  try { await engine.shutdown(); } catch {}
  app.quit();
}

app.whenReady().then(async () => {
  app.setAppUserModelId('tech.xerife.cloudsky');
  config = loadConfig();
  engine = new Engine({
    dataDir, rclonePath, config,
    saveConfig: (c) => { config = c; saveConfig(c); },
    log: (line) => { console.log(line); registrar(line); },
    onState: (s) => { send('estado', s); updateTray(s); },
  });
  // depois de qualquer login (QR, telefone ou reconexão) monta a unidade sozinho
  engine.onLoggedIn = () => { if (config.autoMount !== false) doMount().then(() => engine.refreshLetters()).catch(() => {}); };
  createWindow();
  tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.on('click', () => { win.show(); win.focus(); });
  updateTray(engine.state());
  engine.refreshLetters();

  // reconecta sozinho e monta se estava configurado
  try {
    await engine.resume();
  } catch (e) { engine.log('Reconnexion impossible :', e.message); }
  engine.refreshLetters();
});

app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
app.on('before-quit', (e) => { if (!quitting) { e.preventDefault(); quitApp(); } });

// ---------- IPC (só invoke; o renderer não tem Node) ----------
const wrap = (fn) => async (_e, ...args) => {
  try { return { ok: true, data: await fn(...args) }; }
  catch (e) { const m = traduz(e); if (engine) engine.log('Erreur :', m); return { ok: false, error: m }; }
};
function traduz(e) {
  const m = e.errorMessage || e.message || String(e);
  const map = {
    PHONE_NUMBER_INVALID: 'Numéro de téléphone invalide. Saisissez-le avec l\'indicatif, ex. : +33 6 12 34 56 78',
    PHONE_CODE_INVALID: 'Code incorrect.',
    PHONE_CODE_EXPIRED: 'Code expiré. Demandez-en un autre.',
    PASSWORD_HASH_INVALID: 'Mot de passe de vérification en deux étapes incorrect.',
    API_ID_INVALID: 'Cette copie de CloudSky a une clé d\'application invalide. Téléchargez la version la plus récente.',
    FLOOD_WAIT: 'Trop de tentatives. Patientez quelques minutes.',
    PHONE_NUMBER_BANNED: 'Ce numéro a été banni par Telegram.',
  };
  for (const k of Object.keys(map)) if (m.includes(k)) return map[k];
  return m;
}

ipcMain.handle('estado', wrap(async () => engine.state()));
ipcMain.handle('enviarCodigo', wrap((phone) => engine.sendCode(phone)));
ipcMain.handle('entrar', wrap((code) => engine.signIn(code)));
ipcMain.handle('senha', wrap((pw) => engine.checkPassword(pw)));
ipcMain.handle('qrIniciar', wrap(() => { engine.startQr().catch((e) => send('erro', traduz(e))); return true; }));
ipcMain.handle('qrCancelar', wrap(() => engine.cancelQr()));
ipcMain.handle('pararReconexao', wrap(() => engine.pararReconexao()));
ipcMain.handle('limparPrevias', wrap(() => engine.limparPrevias()));
ipcMain.handle('montar', wrap((letter) => doMount(letter)));
ipcMain.handle('desmontar', wrap(() => engine.unmount()));
ipcMain.handle('instalarWinfsp', wrap(async () => {
  const ok = await instalarWinfsp();
  if (!ok) throw new Error('WinFsp n\'a pas été installé. Réessayez et cliquez sur « Oui » quand Windows demande l\'autorisation.');
  // estava no modo limitado: remonta no modo completo
  if (engine.mounter.letter && engine.mounter.mode !== 'rclone') { const L = engine.mounter.letter; await engine.unmount(); await doMount(L); }
  return true;
}));
ipcMain.handle('abrirUnidade', wrap(() => { if (engine.mounter.letter) shell.openPath(`${engine.mounter.letter}:\\`); }));
ipcMain.handle('letras', wrap(() => engine.refreshLetters()));
ipcMain.handle('backup', wrap(() => engine.backupNow()));
ipcMain.handle('conversas', wrap(() => engine.listarConversas()));
ipcMain.handle('salvarSync', wrap((o) => engine.salvarSync(o)));
ipcMain.handle('sincronizar', wrap(() => { engine.sincronizar().catch((e) => send('erro', traduz(e))); return true; }));
ipcMain.handle('buscarMudancas', wrap(() => engine.buscarMudancas()));
ipcMain.handle('reativarPasta', wrap((k) => engine.reativarPasta(k)));
ipcMain.handle('sair', wrap(async () => { await engine.logout(); }));
ipcMain.handle('abrirLink', wrap((which) => shell.openExternal(which === 'tg' ? 'https://t.me/xerifetech' : YT_URL)));
ipcMain.handle('abrirDados', wrap(() => shell.openPath(dataDir)));
ipcMain.handle('opcoes', wrap(() => ({
  autoMount: config.autoMount !== false,
  autoStart: autoStartAtivo(),
  autoStartDisponivel: autoStartDisponivel(),
  cacheSizeGB: config.cacheSizeGB || 10,
  miniaturas: config.miniaturas !== false,
  modoEnvio: config.modoEnvio === 'cache' ? 'cache' : 'direto',
  cachePreviasMB: engine._limitePrevias(),
  pastaCache: engine._pastaCache(),
  pastaCachePadrao: !config.pastaCache,
  portable: !!portableDir,
})));
ipcMain.handle('salvarOpcoes', wrap(async (o) => {
  if ('autoMount' in o) config.autoMount = !!o.autoMount;
  if ('cacheSizeGB' in o) engine.setCacheSize(o.cacheSizeGB);
  if ('miniaturas' in o) engine.setMiniaturas(o.miniaturas);
  if ('autoStart' in o) definirAutoStart(!!o.autoStart);
  saveConfig(config);
  const remontar = engine.setOpcoesCache({ modoEnvio: o.modoEnvio, cachePreviasMB: o.cachePreviasMB, pastaCache: o.pastaCache });
  if (remontar) {
    const ocupado = engine.server && [...engine.server.active.values()].some((a) => a.type === 'enviando');
    if (ocupado) return { remontar: 'depois' };
    const L = engine.mounter.letter;
    await engine.unmount();
    await doMount(L);
    return { remontar: 'feito' };
  }
  return true;
}));
ipcMain.handle('escolherPastaCache', wrap(async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Dossier du cache de CloudSky', properties: ['openDirectory', 'createDirectory'], defaultPath: engine._pastaCache() });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  if (engine.mounter.letter && p.toUpperCase().startsWith(engine.mounter.letter + ':')) throw new Error('Le cache ne peut pas être placé à l\'intérieur de l\'unité CloudSky elle-même.');
  return path.join(p, 'CloudSky-cache');
}));
ipcMain.handle('sauvegardeInfo', wrap(() => engine.backupLocalInfo()));
ipcMain.handle('sauvegardeSalvar', wrap((o) => engine.salvarBackupLocal(o)));
ipcMain.handle('sauvegardeAgora', wrap(() => engine.backupLocalAgora()));
ipcMain.handle('sauvegardeParar', wrap(() => engine.pararBackupLocal()));
ipcMain.handle('escolherPastaSauvegarde', wrap(async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Dossier à sauvegarder automatiquement',
    properties: ['openDirectory'],
    defaultPath: app.getPath('documents'),
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  if (engine.mounter.letter && p.toUpperCase().startsWith(engine.mounter.letter + ':')) {
    throw new Error('Le dossier à sauvegarder ne peut pas se trouver à l\'intérieur de l\'unité CloudSky elle-même.');
  }
  return p;
}));
ipcMain.handle('cifraLigar', wrap((senha, perfil) => engine.ligarCifra(senha, perfil)));
ipcMain.handle('cifraDesligar', wrap(() => engine.desligarCifra()));
ipcMain.handle('cifraDesbloquear', wrap((senha) => engine.desbloquearCifra(senha)));
ipcMain.handle('cifraTrocar', wrap((atual, nova, perfil) => engine.trocarSenhaCifra(atual, nova, perfil)));
