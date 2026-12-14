'use strict';
// Sauvegarde automatique de dossiers locaux vers l'unité CloudSky (Telegram).
// Le dossier choisi est scanné à intervalle régulier : les fichiers nouveaux ou
// modifiés sont envoyés dans l'unité (un sous-dossier par PC), et l'état est
// conservé dans un petit JSON pour ne jamais renvoyer deux fois le même fichier.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const VERSAO = 1;
// Taille maximale par message Telegram (comme l'unité montée).
const PARTE_MAX = 1500 * 1024 * 1024;
const IGNORAR = new Set(['desktop.ini', 'thumbs.db', 'ehthumbs.db', '.ds_store']);
// Fichiers temporaires des logiciels (Office, navigateurs, éditeurs…)
const IGNORAR_RE = /^(~\$|\.~)|\.(tmp|part|crdownload|download)$/i;

function nomeSeguro(s) {
  return String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+$/, '').trim() || 'PC';
}

function normDestino(d) {
  let s = String(d || '/Sauvegardes').replace(/\\/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  s = s.replace(/\/+/g, '/').replace(/\/+$/, '');
  return s || '/Sauvegardes';
}

class BackupLocal {
  /** @param {import('./engine').Engine} engine */
  constructor(engine) {
    this.engine = engine;
    this.stateFile = path.join(engine.dataDir, 'sauvegarde-local.json');
    this.state = { version: VERSAO, files: {}, last: null };
    this._load();
    this.running = null;
    this._prog = null;
    this._timer = null;
    this._cancel = false;
    this._inicio = null;
    this._tentativa = 0;
  }

  _load() {
    try {
      const j = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      if (j && typeof j === 'object') {
        this.state = { version: VERSAO, files: j.files && typeof j.files === 'object' ? j.files : {}, last: j.last || null };
      }
    } catch {}
  }

  _save() {
    try {
      const tmp = this.stateFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.state));
      fs.renameSync(tmp, this.stateFile);
    } catch (e) {
      this.engine.log('Sauvegarde locale : impossible d\'enregistrer l\'état :', e.message);
    }
  }

  conf() {
    const c = this.engine.config.backupLocal || {};
    return {
      ligado: !!c.ligado,
      origem: c.origem || '',
      destino: normDestino(c.destino || '/Sauvegardes'),
      intervaloMin: Math.max(5, Math.min(24 * 60, Number(c.intervaloMin) || 60)),
      apagarRemovidos: c.apagarRemovidos !== false,
      incluirOcultos: !!c.incluirOcultos,
    };
  }

  get hostname() { return nomeSeguro(os.hostname()); }

  info() {
    const c = this.conf();
    const files = Object.keys(this.state.files).length;
    const bytes = Object.values(this.state.files).reduce((a, f) => a + (Number(f.size) || 0), 0);
    return {
      ...c,
      hostname: this.hostname,
      destinoEfetivo: c.origem ? normDestino(c.destino) + '/' + this.hostname : normDestino(c.destino),
      arquivos: files,
      bytes,
      ultimo: this.state.last,
      rodando: !!this.running,
      progresso: this._prog,
      proxima: this._proxima(c),
    };
  }

  salvar(patch) {
    const atual = this.engine.config.backupLocal || {};
    const novo = { ...atual, ...(patch || {}) };
    if (novo.origem !== undefined) novo.origem = String(novo.origem || '').trim();
    if (novo.destino !== undefined) novo.destino = normDestino(novo.destino);
    if (novo.intervaloMin !== undefined) novo.intervaloMin = Math.max(5, Math.min(24 * 60, Number(novo.intervaloMin) || 60));
    novo.apagarRemovidos = novo.apagarRemovidos !== false;
    this.engine.config.backupLocal = novo;
    this.engine.saveConfig(this.engine.config);
    this.agendar();
    this.engine._emit();
    if (novo.ligado && novo.origem) {
      this.engine.log(`Sauvegarde locale activée : « ${novo.origem} » → ${normDestino(novo.destino)}/${this.hostname} (toutes les ${novo.intervaloMin} min).`);
    }
    return this.info();
  }

  _proxima(c) {
    if (!c.ligado || !c.origem) return null;
    const base = Math.max(this.state.last || 0, this._tentativa || 0);
    return Math.max(base + c.intervaloMin * 60 * 1000, (this._inicio || 0) + 30 * 1000);
  }

  agendar() {
    clearTimeout(this._timer);
    this._timer = null;
    if (!this._inicio) this._inicio = Date.now();
    const c = this.conf();
    if (!c.ligado || !c.origem) return;
    const prox = this._proxima(c);
    if (prox === null) return;
    const espera = Math.max(5000, prox - Date.now());
    this._timer = setTimeout(() => {
      this.executar(false)
        .catch((e) => this.engine.log('Sauvegarde locale :', e.message))
        .finally(() => this.agendar());
    }, espera);
    if (this._timer.unref) this._timer.unref();
  }

  parar() {
    clearTimeout(this._timer);
    this._timer = null;
    this._cancel = true;
  }

  /** Arrête la sauvegarde en cours (le bouton « Arrêter »). */
  cancelar() {
    if (!this.running) return false;
    this._cancel = true;
    this.engine.log('Sauvegarde locale : arrêt demandé, la sauvegarde s\'arrête après le fichier en cours.');
    return true;
  }

  async _scan(dir) {
    const out = [];
    const incluirOcultos = this.conf().incluirOcultos;
    const walk = async (atual, rel) => {
      if (this._cancel) return;
      let ents;
      try { ents = await fsp.readdir(atual, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (this._cancel) return;
        const nome = e.name;
        if (IGNORAR.has(nome.toLowerCase())) continue;
        if (!incluirOcultos && nome.startsWith('.')) continue;
        if (IGNORAR_RE.test(nome)) continue;
        const abs = path.join(atual, nome);
        const r = rel ? rel + '/' + nome : nome;
        if (e.isDirectory()) { await walk(abs, r); continue; }
        if (!e.isFile()) continue; // liens symboliques ignorés (pas de boucle)
        let st;
        try { st = await fsp.stat(abs); } catch { continue; }
        out.push({ abs, rel: r, size: st.size, mtime: st.mtimeMs });
      }
    };
    await walk(dir, '');
    return out;
  }

  /** Supprime des messages qui ne sont plus utilisés (fonctionne même sans WinFsp). */
  _apagar(parts) {
    if (!parts || !parts.length) return Promise.resolve();
    const e = this.engine;
    if (e.server) return e.apagarOrfas(parts).catch(() => {});
    // Sans serveur WebDAV : suppression directe, regroupée par conversation.
    const grupos = new Map();
    for (const pt of parts) {
      const k = pt && pt.chat ? `${pt.chat.type}:${pt.chat.id}` : '';
      if (!grupos.has(k)) grupos.set(k, { chat: pt && pt.chat ? pt.chat : null, ids: [] });
      grupos.get(k).ids.push(pt.msgId);
    }
    for (const g of grupos.values()) {
      try { e.tg.deleteMessages(g.ids, g.chat).catch(() => {}); } catch {}
    }
    return Promise.resolve();
  }

  async _enviar(arq, remoto, cifrar) {
    if (!arq.size) return []; // fichier vide : rien à envoyer (comme l'unité montée)
    const tg = this.engine.tg;
    const nPartes = Math.max(1, Math.ceil(arq.size / PARTE_MAX));
    const nome = path.basename(arq.abs);
    const parts = [];
    for (let i = 0; i < nPartes; i++) {
      if (this._cancel) throw new Error('Sauvegarde annulée');
      const inicio = i * PARTE_MAX;
      const fim = Math.min(arq.size, inicio + PARTE_MAX) - 1;
      const tam = fim - inicio + 1;
      const nomeTg = cifrar ? `${crypto.randomBytes(8).toString('hex')}.tdc`
        : nPartes > 1 ? `${nome}.parte${String(i + 1).padStart(3, '0')}` : nome;
      const envio = tg.novoEnvio({
        nome: nomeTg,
        tamanho: tam,
        cifrar,
        onProgress: (n) => {
          if (!this._prog) return;
          this._prog.bytesFeitos = this._prog.bytesBase + inicio + n;
          this.engine._emit();
        },
      });
      try {
        const stream = fs.createReadStream(arq.abs, { start: inicio, end: fim, highWaterMark: 1024 * 1024 });
        for await (const chunk of stream) {
          if (this._cancel) { envio.cancelar(); throw new Error('Sauvegarde annulée'); }
          await envio.escrever(chunk);
        }
        const caption = cifrar ? '🔒 CloudSky (sauvegarde chiffrée)'
          : `📁 ${remoto}${nPartes > 1 ? ` (partie ${i + 1}/${nPartes})` : ''}`;
        const r = await envio.concluir(caption);
        const part = { msgId: r.msgId, size: r.size };
        if (r.cx) part.cx = r.cx;
        parts.push(part);
      } catch (e) {
        try { envio.cancelar(); } catch {}
        this._apagar(parts).catch(() => {}); // ne laisse pas de parties orphelines dans Telegram
        throw e;
      }
    }
    return parts;
  }

  async executar(manual) {
    if (this.running) return this.running;
    this._tentativa = Date.now();
    const c = this.conf();
    if (!c.origem) throw new Error('Choisissez d\'abord le dossier à sauvegarder.');
    if (!this.engine.tg || !this.engine.tg.peer) throw new Error('Connectez-vous à Telegram d\'abord.');
    if (!manual && !c.ligado) return null;
    if (!fs.existsSync(c.origem)) throw new Error(`Le dossier à sauvegarder n'existe pas : ${c.origem}`);
    if (this.engine.config.cifrar && !this.engine.tg.chave) {
      throw new Error('Le chiffrement est activé mais verrouillé sur cet ordinateur : saisissez le mot de passe dans l\'onglet Chiffrement avant de sauvegarder.');
    }

    this._cancel = false;
    this.running = (async () => {
      const t0 = Date.now();
      const cifrar = (this.engine.config.cifrar && this.engine.tg.chave) || null;
      const base = normDestino(c.destino) + '/' + this.hostname;
      this._prog = { fase: 'scan', atual: null, total: 0, feitos: 0, bytesTotal: 0, bytesFeitos: 0, bytesBase: 0 };
      this.engine._emit();
      const scan = await this._scan(c.origem);
      if (this._cancel) throw new Error('Sauvegarde annulée');
      const antes = this.state.files;
      const vistos = new Set();
      const pendentes = scan.filter((a) => {
        vistos.add(a.rel);
        const old = antes[a.rel];
        return !old || old.size !== a.size || Math.abs((Number(old.mtime) || 0) - a.mtime) > 1500;
      });
      const totalBytes = pendentes.reduce((s, a) => s + a.size, 0);
      this._prog = { fase: 'envio', total: pendentes.length, feitos: 0, bytesTotal: totalBytes, bytesFeitos: 0, bytesBase: 0, atual: null };
      this.engine.log(`Sauvegarde locale : ${pendentes.length} fichier(s) à envoyer (${(totalBytes / 1048576).toFixed(1).replace('.', ',')} Mo).`);
      this.engine._emit();

      // Crée les dossiers de destination une seule fois.
      const dirs = new Set();
      for (const a of pendentes) {
        let x = '';
        for (const seg of path.posix.dirname(a.rel).split('/')) {
          if (!seg || seg === '.') continue;
          x = x ? x + '/' + seg : seg;
          dirs.add(x);
        }
      }
      for (const d of dirs) {
        try { this.engine.index.mkdirp(base + '/' + d, true); } catch {}
      }
      if (dirs.size) this.engine.index.changed();

      let novos = 0, falhas = 0;
      for (const arq of pendentes) {
        if (this._cancel) break;
        const remoto = base + '/' + arq.rel;
        this._prog.atual = arq.rel;
        this._prog.bytesBase = this._prog.bytesFeitos;
        this.engine._emit();
        try {
          this.engine.index.mkdirp(path.posix.dirname(remoto), true);
          const parts = await this._enviar(arq, remoto, cifrar);
          const antigas = this.engine.index.putFile(remoto, { size: arq.size, parts, mtime: arq.mtime });
          if (antigas.length) this._apagar(antigas);
          this.state.files[arq.rel] = { size: arq.size, mtime: arq.mtime, remote: remoto, parts };
          novos++;
          this._prog.feitos++;
          this._save();
          this.engine._emit();
        } catch (e) {
          falhas++;
          this.engine.log(`Sauvegarde locale : échec pour ${arq.rel} — ${e.message}`);
        }
      }

      // Fichiers supprimés localement.
      let apagados = 0;
      for (const [rel, old] of Object.entries(antes)) {
        if (vistos.has(rel)) continue;
        if (c.apagarRemovidos && old && old.remote) {
          try {
            const parts = this.engine.index.remove(old.remote);
            this._apagar(parts);
            apagados++;
          } catch {}
        }
        delete this.state.files[rel];
      }

      this.state.last = this._cancel ? this.state.last : Date.now();
      this._save();
      const seg = Math.max(1, Math.round((Date.now() - t0) / 1000));
      const parado = this._cancel ? ' (arrêtée)' : '';
      this.engine.log(`Sauvegarde locale terminée${parado} : ${novos} envoyé(s)${apagados ? `, ${apagados} retiré(s)` : ''}${falhas ? `, ${falhas} échec(s)` : ''} en ${seg} s.`);
      this.engine.index.changed();
      this._prog = null;
      this.engine._emit();
      return { novos, apagados, falhas, total: scan.length, parado: !!this._cancel };
    })().finally(() => {
      this.running = null;
      this._prog = null;
      this.engine._emit();
    });
    return this.running;
  }
}

module.exports = { BackupLocal, normDestino };
