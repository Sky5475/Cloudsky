'use strict';
// Sauvegarde automatique : scan incrémental, envoi, mise à jour de l'index,
// fichiers vides, renommage et suppression.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { IndexStore } = require('../src/index-store');
const { BackupLocal, normDestino } = require('../src/backup-local');

(async () => {
  assert.strictEqual(normDestino('Sauvegardes'), '/Sauvegardes');
  assert.strictEqual(normDestino('\\Sauvegardes\\PC\\'), '/Sauvegardes/PC');

  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudsky-backup-'));
  const src = path.join(base, 'src');
  fs.mkdirSync(path.join(src, 'photos', '2026'), { recursive: true });
  fs.writeFileSync(path.join(src, 'notes.txt'), 'bonjour');
  fs.writeFileSync(path.join(src, 'vide.txt'), '');
  fs.writeFileSync(path.join(src, 'photos', '2026', 'a.jpg'), Buffer.alloc(3000, 1));
  fs.writeFileSync(path.join(src, '~$temp.docx'), 'temporaire ignoré');

  const enviados = [];
  const apagadosNoTelegram = [];
  const index = new IndexStore(path.join(base, 'indice.json'));
  const engine = {
    dataDir: base,
    config: { backupLocal: { ligado: true, origem: src, destino: '/Sauvegardes', intervaloMin: 60 } },
    index,
    log: () => {},
    saveConfig: () => {},
    _emit: () => {},
    apagarOrfas: async () => {},
    tg: {
      peer: {},
      novoEnvio: ({ nome }) => {
        let recebido = 0;
        return {
          escrever: async (b) => { recebido += b.length; },
          concluir: async () => { enviados.push(nome); return { msgId: enviados.length, size: recebido }; },
          cancelar: () => {},
        };
      },
      deleteMessages: async (ids) => { apagadosNoTelegram.push(...ids); },
    },
  };

  const b = new BackupLocal(engine);
  const host = b.hostname;
  const r1 = await b.executar(true);
  assert.deepStrictEqual({ novos: r1.novos, total: r1.total, falhas: r1.falhas }, { novos: 3, total: 3, falhas: 0 });
  assert.deepStrictEqual(enviados.slice().sort(), ['a.jpg', 'notes.txt']);
  assert.strictEqual(index.stats().files, 3, 'les 3 fichiers sont dans l\'index (vide inclus)');
  const vazio = index.get(`/Sauvegardes/${host}/vide.txt`);
  assert.ok(vazio && vazio.size === 0 && vazio.parts.length === 0, 'fichier vide : indexé sans message Telegram');

  const r2 = await b.executar(true);
  assert.strictEqual(r2.novos, 0, 'fichiers inchangés : rien n\'est renvoyé');

  // Même taille, contenu différent : la date de modification déclenche le renvoi.
  const t = new Date(Date.now() + 5000);
  fs.writeFileSync(path.join(src, 'notes.txt'), 'bonsoir');
  fs.utimesSync(path.join(src, 'notes.txt'), t, t);
  const r3 = await b.executar(true);
  assert.strictEqual(r3.novos, 1, 'fichier modifié (même taille) : renvoyé');

  // Renommer = nouveau fichier + ancien retiré.
  fs.renameSync(path.join(src, 'photos', '2026', 'a.jpg'), path.join(src, 'photos', '2026', 'b.jpg'));
  const apagadosAntes = apagadosNoTelegram.length;
  const r4 = await b.executar(true);
  assert.deepStrictEqual({ novos: r4.novos, apagados: r4.apagados }, { novos: 1, apagados: 1 }, 'renommage : envoyé et ancien retiré');
  assert.ok(index.get(`/Sauvegardes/${host}/photos/2026/b.jpg`), 'nouveau nom présent dans l\'unité');
  assert.strictEqual(index.get(`/Sauvegardes/${host}/photos/2026/a.jpg`), null, 'ancien nom retiré de l\'unité');
  assert.strictEqual(apagadosNoTelegram.length - apagadosAntes, 1, 'ancien message supprimé dans Telegram');

  // Suppression locale.
  fs.rmSync(path.join(src, 'photos'), { recursive: true, force: true });
  const r5 = await b.executar(true);
  assert.strictEqual(r5.apagados, 1, 'fichier supprimé localement : retiré de l\'unité');
  assert.strictEqual(index.stats().files, 2, 'notes.txt et vide.txt restent dans l\'index');

  // Réglages : normalisation du chemin et de la fréquence.
  const info = b.salvar({ ligado: true, origem: src, destino: '\\Sauvegardes\\Test\\', intervaloMin: 3 });
  assert.strictEqual(info.destino, '/Sauvegardes/Test');
  assert.strictEqual(info.intervaloMin, 5, 'fréquence minimale de 5 minutes');
  assert.ok(info.proxima > Date.now(), 'prochaine sauvegarde planifiée');
  assert.strictEqual(info.arquivos, 2);
  b.parar();

  fs.rmSync(base, { recursive: true, force: true });
  console.log('OK: sauvegarde locale incrémentale (vide, modification, renommage, suppression)');
})().catch((e) => { console.error(e); process.exit(1); });
