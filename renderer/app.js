// Interface de CloudSky (sans Node : uniquement window.api via preload)
const cache = new Map();
const $ = (id) => {
  let el = cache.get(id);
  if (!el) { el = document.getElementById(id); cache.set(id, el); }
  return el;
};
const api = window.api;
let estado = null;
let telaAtual = 'unidade';
let aba = 'qr';
let qrPedido = false;

const nf = new Intl.NumberFormat('fr-FR');
const fmt = (b) => {
  if (!b) return '0 o';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1);
  return (b / 1024 ** i).toFixed(i ? 1 : 0).replace('.', ',') + ' ' + u[i];
};

function toast(msg, erro) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast' + (erro ? ' erro' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add('oculto'), erro ? 7000 : 3500);
}

async function chamar(botao, fn, ...args) {
  if (botao) botao.disabled = true;
  const cartao = botao && botao.closest('.cartao');
  const erroEl = cartao && cartao.querySelector('.erro-inline');
  if (erroEl) erroEl.classList.add('oculto');
  try {
    const r = await api[fn](...args);
    if (!r.ok) {
      toast(r.error, true);
      if (erroEl) { erroEl.textContent = r.error; erroEl.classList.remove('oculto'); }
      return null;
    }
    return r.data === undefined ? true : r.data;
  } finally { if (botao) botao.disabled = false; }
}

const telas = { unidade: 'telaUnidade', sync: 'telaSync', backup: 'telaBackup', opcoes: 'telaOpcoes', cifra: 'telaCifra', registro: 'telaRegistro' };
function mostrar(id) {
  for (const s of document.querySelectorAll('.tela')) s.classList.toggle('oculto', s.id !== id);
}

const navBtns = [...document.querySelectorAll('.nav')];
const abaBtns = [...document.querySelectorAll('.aba')];
const nav = document.querySelector('nav');

// ---------- rendu (regroupé : un seul dessin par image) ----------
let agendado = false;
let ultimo = null;
function aoMudar(s) {
  ultimo = s;
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(() => { agendado = false; render(ultimo); });
}

function render(s) {
  if (!s) return;
  estado = s;
  const logado = s.status === 'conectado' || s.status === 'montado';
  nav.classList.toggle('oculto', !logado);

  const u = $('usuario');
  if (s.user) {
    u.innerHTML = 'Connecté en tant que<br><b></b>';
    u.querySelector('b').textContent = s.user.name || s.user.phone;
  } else if (u.innerHTML) u.innerHTML = '';

  $('semChave').classList.toggle('oculto', !!s.hasApi);
  if (!logado) {
    mostrar('telaLogin');
    const reconectando = s.status === 'reconectando';
    $('passoReconectando').classList.toggle('oculto', !reconectando);
    $('dicaReconectando').textContent = s.semRede
      ? 'Pas de réseau ou Telegram ne répond pas. Nouvelle tentative automatique… (la connexion reste enregistrée)'
      : 'Utilisation de la connexion enregistrée. Pas besoin de rescanner.';
    const inicio = s.status === 'desconectado' || s.status === 'aguardando-qr';
    $('abas').classList.toggle('oculto', !inicio);
    $('passoQr').classList.toggle('oculto', !(inicio && aba === 'qr'));
    $('passoTel').classList.toggle('oculto', !(inicio && aba === 'tel'));
    $('passoCod').classList.toggle('oculto', s.status !== 'aguardando-codigo');
    $('passoSenha').classList.toggle('oculto', s.status !== 'aguardando-senha');
    for (const x of abaBtns) x.classList.toggle('ativo', x.dataset.aba === aba);
    if (s.qr) { $('qrImg').src = s.qr.dataUrl; $('qrCarregando').classList.add('oculto'); }
    else { $('qrImg').removeAttribute('src'); $('qrCarregando').classList.remove('oculto'); }
    // Le QR Code démarre tout seul, sans clic
    if (s.hasApi && aba === 'qr' && s.status === 'desconectado' && !qrPedido) { qrPedido = true; api.qrIniciar(); }
    if (s.status === 'aguardando-qr') qrPedido = true;
  } else {
    qrPedido = false;
    mostrar(telas[telaAtual] || 'telaUnidade');
    renderSync(s.sync);
  }

  // panneau de l'unité
  const m = s.mounted;
  $('disco').classList.toggle('montado', !!m);
  const chip = $('discoChip');
  if (chip) chip.innerHTML = `<i class="ponto"></i> ${m ? 'Monté' : logado ? 'Prêt' : 'Déconnecté'}`;
  $('discoTitulo').textContent = m ? `CloudSky (${m.letter}:)` : 'CloudSky';
  $('discoSub').textContent = m
    ? 'Monté — ouvrez-le dans l\'Explorateur de fichiers comme un disque classique'
    : (logado ? 'Prêt à monter' : 'Déconnecté');
  $('discoUso').textContent = `${fmt(s.stats.bytes)} utilisés · espace illimité`;
  $('btMontar').classList.toggle('oculto', !!m);
  $('btAbrir').classList.toggle('oculto', !m);
  $('btDesmontar').classList.toggle('oculto', !m);
  $('letra').disabled = !!m;
  const sel = $('letra');
  const letras = [...new Set([...(m ? [m.letter] : []), ...s.freeLetters])].sort();
  const atual = m ? m.letter : (sel.value || s.letter);
  if (sel.dataset.l !== letras.join()) {
    sel.innerHTML = letras.map((L) => `<option value="${L}">${L}:</option>`).join('');
    sel.dataset.l = letras.join();
  }
  sel.value = letras.includes(atual) ? atual : (letras.includes(s.letter) ? s.letter : letras[letras.length - 1] || '');
  $('nArq').textContent = nf.format(s.stats.files);
  $('nPastas').textContent = nf.format(s.stats.dirs);
  $('nUso').textContent = fmt(s.stats.bytes);
  $('nModo').textContent = m ? (m.mode === 'rclone' ? 'Complet' : 'Natif') : '—';
  $('avisoWinfsp').classList.toggle('oculto', s.winfsp);
  if (s.channel) $('nomeCanal').textContent = s.channel.title;
  const mi = s.miniaturas;
  $('infoMiniaturas').textContent = !mi || !mi.ligado ? 'Désactivé.'
    : !s.mounted ? 'Démarre quand l\'unité est montée.'
    : mi.total ? `${nf.format(mi.feitos)} sur ${nf.format(mi.total)} prêtes${mi.rodando ? ' — préparation…' : mi.feitos >= mi.total ? ' ✓' : ''}`
    : (mi.ativo ? 'Démarrage…' : '');
  $('infoPrevias').textContent = s.previas
    ? `Utilisé : ${fmt(s.previas.bytes)} sur ${fmt(s.previas.limite)} (${nf.format(s.previas.arquivos)} aperçus)`
    : (s.cachePreviasMB === 0 ? 'Désactivé : rien n\'est conservé sur le disque.' : '');
  $('infoPastaCache').textContent = s.pastaCache || '';
  renderCifra(s.cifra);
  renderBackup(s.backupLocal);
  renderAtividade(s.activity);
  renderLog(s.log);
}

let atvAssin = '';
function renderAtividade(lista) {
  const assin = lista.map((a) => `${a.type}|${a.name}|${a.done}|${a.total}`).join('\n');
  if (assin === atvAssin) return;
  atvAssin = assin;
  const at = $('atividade');
  if (!lista.length) {
    if (at.firstElementChild && at.children.length === 1 && at.firstElementChild.classList.contains('vazio')) return;
    at.innerHTML = '<p class="vazio">Aucun transfert en cours.</p>';
    return;
  }
  at.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const a of lista) {
    const pct = a.total ? Math.min(100, (a.done / a.total) * 100) : 0;
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML = '<span class="tipo"></span><span class="nome"></span><span></span><div class="barra"><i></i></div>';
    el.children[0].textContent = a.type;
    el.children[1].textContent = a.name;
    el.children[2].textContent = a.total ? `${fmt(a.done)} / ${fmt(a.total)}` : fmt(a.done);
    el.querySelector('.barra i').style.width = pct.toFixed(1) + '%';
    frag.appendChild(el);
  }
  at.appendChild(frag);
}

let logAssin = '';
function renderLog(linhas) {
  const assin = linhas.length + '|' + (linhas[linhas.length - 1] || '');
  if (assin === logAssin) return;
  logAssin = assin;
  const log = $('log');
  const fim = log.scrollTop + log.clientHeight >= log.scrollHeight - 10;
  log.textContent = linhas.join('\n');
  if (fim) log.scrollTop = log.scrollHeight;
}

// ---------- événements ----------
for (const b of navBtns) b.addEventListener('click', async () => {
  for (const x of navBtns) x.classList.toggle('ativo', x === b);
  telaAtual = b.dataset.tela;
  if (telaAtual === 'opcoes') carregarOpcoes();
  if (telaAtual === 'sync' && !conversas) carregarConversas();
  if (telaAtual === 'backup') carregarBackup();
  if (estado) render(estado);
});



function normalizaTelefone(p) {
  let s = String(p || '').trim();
  const temMais = s.startsWith('+') || s.startsWith('00');
  let d = s.replace(/[^0-9]/g, '');
  if (s.startsWith('00')) d = d.slice(2);
  // Numéro national français : 06 12 34 56 78 -> +33 6 12 34 56 78
  if (!temMais && d.startsWith('0') && d.length === 10) d = '33' + d.slice(1);
  if (d.length < 8) return null;
  return '+' + d;
}

const previa = () => {
  const v = $('tel').value.trim();
  const n = normalizaTelefone(v);
  $('telPrevia').textContent = v
    ? (n ? 'Le code part vers : ' + n : 'Numéro incomplet : saisissez l\'indicatif + le numéro.')
    : '';
};
$('tel').addEventListener('input', previa);
for (const b of abaBtns) b.addEventListener('click', () => {
  aba = b.dataset.aba;
  for (const x of abaBtns) x.classList.toggle('ativo', x === b);
  if (aba === 'tel') { api.qrCancelar(); setTimeout(() => $('tel').focus(), 50); }
  else qrPedido = false; // régénère le QR
  if (estado) render(estado);
});
api.aoErro((m) => {
  toast(m, true);
  qrPedido = aba === 'qr';
  setTimeout(() => { qrPedido = false; if (estado) render(estado); }, 5000);
});
$('btCodigo').onclick = async () => {
  const r = await chamar($('btCodigo'), 'enviarCodigo', $('tel').value);
  if (r) {
    $('dicaCod').textContent = r.viaApp
      ? 'Le code est arrivé dans l\'application Telegram (conversation « Telegram »).'
      : 'Le code a été envoyé par SMS.';
    setTimeout(() => $('cod').focus(), 50);
  }
};
$('btVoltarTel').onclick = () => { aba = 'tel'; render({ ...estado, status: 'desconectado' }); };
$('btEntrar').onclick = async () => {
  const r = await chamar($('btEntrar'), 'entrar', $('cod').value);
  if (r && !r.needPassword) toast('Connecté ! Montage de l\'unité…');
  if (r && r.needPassword) setTimeout(() => $('senha').focus(), 50);
};
$('btSenha').onclick = async () => {
  const r = await chamar($('btSenha'), 'senha', $('senha').value);
  $('senha').value = '';
  if (r) toast('Connecté ! Montage de l\'unité…');
};
for (const [inp, bt] of [['tel', 'btCodigo'], ['cod', 'btEntrar'], ['senha', 'btSenha']]) {
  $(inp).addEventListener('keydown', (e) => { if (e.key === 'Enter') $(bt).click(); });
}

$('btMontar').onclick = async () => {
  toast('Montage de l\'unité…');
  if (await chamar($('btMontar'), 'montar', $('letra').value)) toast('Unité montée ! Ouvrez l\'Explorateur de fichiers.');
};
$('btAbrir').onclick = () => api.abrirUnidade();
$('btOutraConta').onclick = () => { qrPedido = false; api.pararReconexao(); };
$('btWinfsp').onclick = async () => {
  toast('Installation de WinFsp… confirmez l\'autorisation de Windows.');
  if (await chamar($('btWinfsp'), 'instalarWinfsp')) toast('WinFsp installé ! L\'unité accepte désormais des fichiers de toute taille.');
};
$('btDesmontar').onclick = () => chamar($('btDesmontar'), 'desmontar');
$('letra').addEventListener('focus', () => api.letras());

let pastaCacheEscolhida; // undefined = inchangé ; '' = dossier par défaut
const radiosModo = [...document.querySelectorAll('input[name=modoEnvio]')];
const modoEscolhido = () => (radiosModo.find((r) => r.checked) || {}).value || 'direto';
const atualizaModo = () => $('lblCache').classList.toggle('oculto', modoEscolhido() !== 'cache');
for (const r of radiosModo) r.addEventListener('change', atualizaModo);

async function carregarOpcoes() {
  const o = await chamar(null, 'opcoes');
  if (!o) return;
  $('optAutoMount').checked = o.autoMount;
  $('optAutoStart').checked = o.autoStart;
  $('optAutoStart').disabled = !o.autoStartDisponivel;
  $('dicaAutoStart').textContent = o.autoStartDisponivel
    ? (o.autoStart
      ? 'Activé : CloudSky se lance tout seul à l\'ouverture de session, réduit dans la zone de notification.'
      : 'À activer à la demande : CloudSky se lancera tout seul à l\'ouverture de session et se connectera en arrière-plan.')
    : 'Disponible uniquement dans la version installée ou portable (pas en mode développement).';
  $('optCache').value = o.cacheSizeGB;
  $('optMiniaturas').checked = o.miniaturas;
  for (const r of radiosModo) r.checked = r.value === o.modoEnvio;
  const sel = $('optPrevias');
  if (![...sel.options].some((x) => Number(x.value) === o.cachePreviasMB)) {
    sel.add(new Option(`${o.cachePreviasMB} Mo`, String(o.cachePreviasMB)));
  }
  sel.value = String(o.cachePreviasMB);
  pastaCacheEscolhida = undefined;
  $('infoPastaCache').textContent = o.pastaCache;
  atualizaModo();
}

$('btPastaCache').onclick = async () => {
  const p = await chamar($('btPastaCache'), 'escolherPastaCache');
  if (p) { pastaCacheEscolhida = p; $('infoPastaCache').textContent = p + '  (cliquez sur Enregistrer)'; }
};
$('btPastaPadrao').onclick = () => {
  pastaCacheEscolhida = '';
  $('infoPastaCache').textContent = 'Dossier par défaut (cliquez sur Enregistrer)';
};
$('btSalvarOpc').onclick = async () => {
  const o = {
    autoMount: $('optAutoMount').checked,
    autoStart: $('optAutoStart').checked,
    cacheSizeGB: Number($('optCache').value),
    miniaturas: $('optMiniaturas').checked,
    modoEnvio: modoEscolhido(),
    cachePreviasMB: Number($('optPrevias').value),
  };
  if (pastaCacheEscolhida !== undefined) o.pastaCache = pastaCacheEscolhida;
  const r = await chamar($('btSalvarOpc'), 'salvarOpcoes', o);
  if (!r) return;
  pastaCacheEscolhida = undefined;
  toast(r.remontar === 'feito'
    ? 'Options enregistrées. L\'unité a été remontée avec le nouveau mode.'
    : r.remontar === 'depois'
      ? 'Options enregistrées. Le nouveau mode s\'appliquera à la fin des envois et au prochain montage.'
      : 'Options enregistrées.');
  carregarOpcoes();
};

// ---------- sauvegarde automatique des dossiers locaux ----------
let backup = null;
let backupOrigemEscolhida; // undefined = inchangé
const quandoBackup = (t) => (t ? new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');

function renderBackup(b) {
  if (!b) return;
  backup = b;
  const chip = $('backupChip');
  chip.innerHTML = '<i class="ponto"></i> ';
  const etat = b.rodando ? 'En cours' : !b.ligado ? 'Désactivée' : !b.origem ? 'À configurer' : 'Active';
  chip.appendChild(document.createTextNode(etat));
  chip.classList.toggle('on', !!(b.ligado && b.origem) && !b.rodando);
  chip.classList.toggle('aviso-chip', !!b.rodando || (b.ligado && !b.origem));
  if (document.activeElement !== $('backupOrigem') && backupOrigemEscolhida === undefined) $('backupOrigem').value = b.origem || '';
  if (document.activeElement !== $('backupDestino')) $('backupDestino').value = b.destino || '/Sauvegardes';
  if (document.activeElement !== $('optBackupLigado')) $('optBackupLigado').checked = !!b.ligado;
  if (document.activeElement !== $('optBackupApagar')) $('optBackupApagar').checked = b.apagarRemovidos !== false;
  const sel = $('backupIntervalo');
  if (![...sel.options].some((x) => Number(x.value) === b.intervaloMin)) sel.add(new Option(`${b.intervaloMin} minutes`, String(b.intervaloMin)));
  if (document.activeElement !== sel) sel.value = String(b.intervaloMin);
  $('backupDestinoAjuda').textContent = (b.destino || '/Sauvegardes').replace(/^\//, '').replace(/\//g, '\\') + '\\' + (b.hostname || 'PC');
  $('backupBarra').classList.toggle('oculto', !b.rodando);
  $('btBackupParar').classList.toggle('oculto', !b.rodando);
  if (b.rodando) {
    const p = b.progresso;
    $('backupStatus').textContent = p && p.fase === 'scan'
      ? 'Analyse des fichiers…'
      : p
        ? `Envoi de ${p.feitos}/${p.total} fichier(s)${p.atual ? ` — ${p.atual}` : ''} · ${fmt(p.bytesFeitos)} / ${fmt(p.bytesTotal)}`
        : 'Sauvegarde en cours…';
  } else {
    $('backupStatus').textContent = !b.origem ? 'Choisissez un dossier puis enregistrez.'
      : b.ultimo ? `Dernière sauvegarde : ${quandoBackup(b.ultimo)} · ${nf.format(b.arquivos)} fichier(s) suivi(s) (${fmt(b.bytes)})`
      : 'Pas encore sauvegardé.';
  }
  $('backupInfo').textContent = b.origem
    ? `Destination : ${b.destinoEfetivo} · ${b.ligado ? (b.proxima ? `prochaine sauvegarde : ${quandoBackup(Math.max(b.proxima, Date.now()))}` : 'automatique') : 'automatique désactivée'}`
    : '';
  $('btBackupAgora').disabled = !!b.rodando;
  $('btBackupSalvar').disabled = !!b.rodando;
}

async function carregarBackup() {
  const b = await chamar(null, 'sauvegardeInfo');
  if (!b) return;
  backupOrigemEscolhida = undefined;
  renderBackup(b);
}

$('btBackupEscolher').onclick = async () => {
  const p = await chamar($('btBackupEscolher'), 'escolherPastaSauvegarde');
  if (p) { backupOrigemEscolhida = p; $('backupOrigem').value = p; }
};

function dadosBackup() {
  const o = {
    ligado: $('optBackupLigado').checked,
    destino: $('backupDestino').value,
    intervaloMin: Number($('backupIntervalo').value),
    apagarRemovidos: $('optBackupApagar').checked,
  };
  if (backupOrigemEscolhida !== undefined) o.origem = backupOrigemEscolhida;
  return o;
}

$('btBackupSalvar').onclick = async () => {
  if (!backupOrigemEscolhida && !$('backupOrigem').value) return toast('Choisissez d\'abord le dossier à sauvegarder.', true);
  const r = await chamar($('btBackupSalvar'), 'sauvegardeSalvar', dadosBackup());
  if (!r) return;
  backupOrigemEscolhida = undefined;
  toast($('optBackupLigado').checked ? 'Sauvegarde automatique enregistrée.' : 'Réglages de sauvegarde enregistrés (désactivée).');
  renderBackup(r);
};

$('btBackupAgora').onclick = async () => {
  if (!backupOrigemEscolhida && !$('backupOrigem').value) return toast('Choisissez d\'abord le dossier à sauvegarder.', true);
  if (backupOrigemEscolhida !== undefined) {
    const r = await chamar(null, 'sauvegardeSalvar', dadosBackup());
    if (!r) return;
    backupOrigemEscolhida = undefined;
    renderBackup(r);
  }
  toast('Sauvegarde en cours…');
  const r = await chamar($('btBackupAgora'), 'sauvegardeAgora');
  if (r) toast(`${r.novos} fichier(s) sauvegardé(s)${r.apagados ? `, ${r.apagados} retiré(s)` : ''}${r.falhas ? `, ${r.falhas} échec(s)` : ''}.`);
};

$('btBackupParar').onclick = async () => {
  if (await chamar($('btBackupParar'), 'sauvegardeParar')) toast('Arrêt demandé : la sauvegarde s\'arrête après le fichier en cours.');
};

// ---------- chiffrement facultatif ----------
const DESCR_PERFIL = {
  compat: 'scrypt + AES-256-GCM : format historique, lisible partout. Choisissez-le seulement si les autres profils sont trop lents sur cet ordinateur.',
  renforce: 'Argon2id (64 Mo, 3 passes) + AES-256-GCM : recommandé. Très résistant aux attaques par dictionnaire et par carte graphique.',
  pq: 'Argon2id + AES-256-GCM + ML-KEM-768 (NIST FIPS 203) : enveloppe hybride, prête pour le post-quantique. Un peu plus lent à activer.',
};
const atualizaDicaPerfil = () => {
  $('cifraPerfilDica').textContent = DESCR_PERFIL[$('cifraPerfil').value] || '';
};
$('cifraPerfil').addEventListener('change', atualizaDicaPerfil);
atualizaDicaPerfil();

function renderCifra(c) {
  if (!c) return;
  $('cifraNova').classList.toggle('oculto', c.existe);
  $('cifraDesbloq').classList.toggle('oculto', !c.precisaSenha);
  $('cifraAtiva').classList.toggle('oculto', !(c.existe && c.desbloqueada));
  if (document.activeElement !== $('optCifrar')) $('optCifrar').checked = c.ligado;
  const chip = $('cifraChip');
  const etat = !c.existe ? 'Désactivé' : c.precisaSenha ? 'Verrouillé' : c.ligado ? 'Activé' : 'En pause';
  chip.innerHTML = '<i class="ponto"></i> ';
  chip.appendChild(document.createTextNode(etat));
  chip.classList.toggle('on', !!(c.existe && c.desbloqueada && c.ligado));
  chip.classList.toggle('aviso-chip', !!(c.existe && c.precisaSenha));
  $('cifraStatus').textContent = !c.existe ? 'Désactivé : rien n\'est chiffré pour l\'instant.'
    : c.precisaSenha ? 'Ce compte contient des fichiers chiffrés. Saisissez le mot de passe pour les ouvrir sur cet ordinateur.'
    : c.ligado ? `🔒 Activé : les prochains fichiers envoyés seront chiffrés. Contenu : ${c.arquivo || 'AES-256-CTR'} · Clé : ${c.perfilInfo ? c.perfilInfo.detail : ''}`
    : 'En pause pour les prochains envois (les fichiers déjà chiffrés continuent de s\'ouvrir).';
  if (c.existe && c.perfil) {
    $('cifraNovoPerfil').value = c.perfil;
    $('cifraAtualInfo').textContent = `Profil actuel : ${c.perfilInfo ? `${c.perfilInfo.nom} (${c.perfilInfo.detail})` : c.perfil}.`;
  }
}
const limpaSenhas = () => ['cifraSenha1', 'cifraSenha2', 'cifraSenhaDesbloq', 'cifraAtual', 'cifraNova1', 'cifraNova2']
  .forEach((id) => { $(id).value = ''; });

$('btCifraLigar').onclick = async () => {
  if ($('cifraSenha1').value.length < 6) return toast('Le mot de passe doit contenir au moins 6 caractères.', true);
  if ($('cifraSenha1').value !== $('cifraSenha2').value) return toast('Les deux mots de passe ne correspondent pas.', true);
  const perf = $('cifraPerfil').value;
  if (!confirm(`Notez ce mot de passe en lieu sûr. En cas d'oubli, personne ne pourra ouvrir les fichiers chiffrés.\n\nProfil : ${DESCR_PERFIL[perf]}\n\nActiver le chiffrement ?`)) return;
  if (await chamar($('btCifraLigar'), 'cifraLigar', $('cifraSenha1').value, perf)) { limpaSenhas(); toast('Chiffrement activé.'); }
};
$('btCifraDesbloq').onclick = async () => {
  if (await chamar($('btCifraDesbloq'), 'cifraDesbloquear', $('cifraSenhaDesbloq').value)) {
    limpaSenhas();
    toast('Mot de passe accepté : les fichiers chiffrés s\'ouvrent ici.');
  }
};
$('optCifrar').onchange = async () => {
  const c = estado && estado.cifra;
  if ($('optCifrar').checked && c && !c.desbloqueada) {
    $('optCifrar').checked = false;
    return toast('Déverrouillez d\'abord le chiffrement avec votre mot de passe.', true);
  }
  const r = await chamar(null, $('optCifrar').checked ? 'cifraLigar' : 'cifraDesligar', '');
  if (r) toast($('optCifrar').checked ? 'Les prochains fichiers seront chiffrés.' : 'Chiffrement en pause pour les prochains envois.');
};
$('btCifraTrocar').onclick = async () => {
  if ($('cifraNova1').value !== $('cifraNova2').value) return toast('Les deux nouveaux mots de passe ne correspondent pas.', true);
  if ($('cifraNova1').value.length < 6) return toast('Le nouveau mot de passe doit contenir au moins 6 caractères.', true);
  if (await chamar($('btCifraTrocar'), 'cifraTrocar', $('cifraAtual').value, $('cifraNova1').value, $('cifraNovoPerfil').value)) {
    limpaSenhas();
    toast('Mot de passe et profil enregistrés.');
  }
};
$('btBackup').onclick = async () => { if (await chamar($('btBackup'), 'backup')) toast('Index enregistré dans le canal.'); };
$('btDados').onclick = () => api.abrirDados();
$('btLimparPrevias').onclick = async () => { if (await chamar($('btLimparPrevias'), 'limparPrevias')) toast('Cache de chargement vidé.'); };
$('btSair').onclick = async () => {
  if (!confirm('Se déconnecter ? L\'unité sera démontée. Les fichiers restent dans le canal Telegram.')) return;
  await chamar($('btSair'), 'sair');
};

// ---------- synchronisation ----------
let conversas = null;
const quando = (t) => (t ? new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');
function renderSync(sy) {
  if (!sy) return;
  const st = $('syncStatus');
  if (sy.rodando) {
    const p = sy.progresso;
    st.textContent = p
      ? `Synchronisation de « ${p.conversa} »… ${p.vistos} vérifiés, ${p.novos} nouveaux`
      : 'Synchronisation…';
  } else if (sy.ultimo) {
    st.textContent = `Dernière synchronisation : ${quando(sy.ultimo)} · ${sy.marcadas} conversation(s) cochée(s)`;
  } else {
    st.textContent = sy.marcadas
      ? `${sy.marcadas} conversation(s) cochée(s). Cliquez sur Synchroniser maintenant.`
      : 'Pas encore synchronisé. Cochez les conversations ci-dessous puis cliquez sur Synchroniser maintenant.';
  }
  $('syncBarra').classList.toggle('oculto', !sy.rodando);
  $('btSincronizar').disabled = !!sy.rodando;
  if (document.activeElement !== $('optSyncAuto')) $('optSyncAuto').checked = sy.auto;
  if (!agendaMexida) {
    $('syncModo').value = sy.modo;
    const si = $('syncIntervalo');
    if (![...si.options].some((x) => Number(x.value) === sy.intervaloMin)) {
      si.add(new Option(`${sy.intervaloMin} minutes`, String(sy.intervaloMin)));
    }
    si.value = String(sy.intervaloMin);
    $('syncHorario').value = sy.horario;
    atualizaAgenda();
  }
  $('syncProxima').textContent = !sy.auto
    ? 'Synchronisation automatique désactivée.'
    : !sy.marcadas
      ? 'Cochez au moins une conversation pour que la synchronisation automatique fonctionne.'
      : sy.proxima ? `Prochaine synchronisation : ${quando(Math.max(sy.proxima, Date.now()))}` : '';
  desenharPastas(sy.pastas || []);
}

let pastasAssin = '';
function desenharPastas(lista) {
  const assin = JSON.stringify(lista);
  if (assin === pastasAssin) return;
  pastasAssin = assin;
  const el = $('listaPastas');
  if (!lista.length) {
    el.innerHTML = '<p class="vazio">Aucun dossier pour l\'instant. Créez un dossier dans l\'unité ou un canal privé sur Telegram.</p>';
    return;
  }
  el.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const p of lista) {
    const row = document.createElement('div');
    row.className = 'conv';
    row.innerHTML = '<span class="t"></span><span class="tag"></span>';
    row.querySelector('.t').textContent = p.path.slice(1) + (p.title && p.title !== p.path.slice(1) ? `  (canal « ${p.title} »)` : '');
    row.querySelector('.tag').textContent = p.apagado
      ? 'canal supprimé sur Telegram'
      : p.off ? 'hors de l\'unité' : `${nf.format(p.arquivos)} fichier(s) · synchronisé`;
    if (p.off && !p.apagado) {
      const b = document.createElement('button');
      b.className = 'sec';
      b.textContent = 'Faire revenir';
      b.onclick = async () => {
        if (await chamar(b, 'reativarPasta', p.chave)) toast('Dossier de retour dans l\'unité. Les fichiers apparaissent peu à peu.');
      };
      row.appendChild(b);
    }
    frag.appendChild(row);
  }
  el.appendChild(frag);
}

const rotulo = { salvas: 'Messages enregistrés', canal: 'Canal', grupo: 'Groupe' };
function desenharConversas() {
  const lista = $('listaConv');
  const f = $('filtroConv').value.trim().toLowerCase();
  const mostrar = conversas.filter((c) => !f || c.title.toLowerCase().includes(f));
  if (!mostrar.length) {
    lista.innerHTML = '<p class="vazio">Aucune conversation trouvée.</p>';
    return;
  }
  lista.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const c of mostrar) {
    const el = document.createElement('label');
    el.className = 'conv';
    el.innerHTML = '<input type="checkbox"><span class="t"></span><span class="tag"></span>';
    el.querySelector('input').checked = c.on;
    el.querySelector('input').onchange = (e) => { c.on = e.target.checked; };
    el.querySelector('.t').textContent = c.title;
    el.querySelector('.tag').textContent = [
      rotulo[c.kind],
      c.kind !== 'salvas' && c.criador ? 'à vous' : '',
      c.jaSincronizada ? 'synchronisée' : '',
    ].filter(Boolean).join(' · ');
    frag.appendChild(el);
  }
  lista.appendChild(frag);
}

async function carregarConversas() {
  $('listaConv').innerHTML = '<p class="vazio">Chargement de vos conversations…</p>';
  const r = await chamar(null, 'conversas');
  if (!r) { $('listaConv').innerHTML = '<p class="vazio">Impossible de charger les conversations.</p>'; return; }
  conversas = r;
  desenharConversas();
}

const escolha = () => (conversas || []).map(({ key, title, kind, ref, on }) => ({ key, title, kind, ref, on }));

let filtroT = 0;
$('filtroConv').addEventListener('input', () => {
  if (!conversas) return;
  clearTimeout(filtroT);
  filtroT = setTimeout(desenharConversas, 120);
});
$('btMarcarMeus').onclick = () => {
  if (!conversas) return;
  for (const c of conversas) c.on = c.kind === 'salvas' || c.criador;
  desenharConversas();
};
$('btDesmarcar').onclick = () => {
  if (!conversas) return;
  for (const c of conversas) c.on = false;
  desenharConversas();
};
$('btSalvarConv').onclick = async () => {
  if (conversas && await chamar($('btSalvarConv'), 'salvarSync', { conversas: escolha() })) toast('Choix enregistré.');
};
$('optSyncAuto').onchange = () => chamar(null, 'salvarSync', { conversas: [], auto: $('optSyncAuto').checked });

let agendaMexida = false;
function atualizaAgenda() {
  $('lblIntervalo').classList.toggle('oculto', $('syncModo').value !== 'intervalo');
  $('lblHorario').classList.toggle('oculto', $('syncModo').value !== 'horario');
}
for (const id of ['syncModo', 'syncIntervalo', 'syncHorario']) {
  $(id).addEventListener('input', () => { agendaMexida = true; atualizaAgenda(); });
}
$('btSalvarAgenda').onclick = async () => {
  const r = await chamar($('btSalvarAgenda'), 'salvarSync', {
    conversas: [],
    auto: $('optSyncAuto').checked,
    modo: $('syncModo').value,
    intervaloMin: Number($('syncIntervalo').value),
    horario: $('syncHorario').value,
  });
  if (r) {
    agendaMexida = false;
    toast($('syncModo').value === 'horario' ? `Planification enregistrée : chaque jour à ${$('syncHorario').value}.` : 'Planification enregistrée.');
  }
};
$('btSincronizar').onclick = async () => {
  if (conversas && !(await chamar($('btSincronizar'), 'salvarSync', { conversas: escolha() }))) return;
  if (conversas && !conversas.some((c) => c.on)) return toast('Cochez au moins une conversation.', true);
  if (await chamar($('btSincronizar'), 'sincronizar')) toast('Synchronisation… les fichiers apparaissent dans le dossier Telegram de l\'unité.');
};
$('btBuscar').onclick = async () => {
  const r = await chamar($('btBuscar'), 'buscarMudancas');
  if (r !== null) toast(r === true ? 'Changements de l\'autre ordinateur appliqués.' : 'Tout est déjà à jour.');
};

api.aoMudarEstado(aoMudar);
chamar(null, 'estado').then((s) => s && render(s));

// Mode capture (développement) : ?tela=backup affiche un onglet même sans connexion.
const telaCaptura = new URLSearchParams(location.search).get('tela');
if (telaCaptura && telas[telaCaptura]) {
  setTimeout(() => {
    telaAtual = telaCaptura;
    render = () => {};
    const carregar = { backup: carregarBackup, opcoes: carregarOpcoes, sync: carregarConversas }[telaCaptura];
    if (carregar) carregar();
    mostrar(telas[telaCaptura]);
  }, 500);
}
