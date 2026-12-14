'use strict';
// Chiffrement facultatif des fichiers (écran « Chiffrement »).
// - Le CONTENU de chaque fichier est chiffré en AES-256-CTR avant de quitter le PC
//   (Telegram ne reçoit que des octets brouillés). CTR est le seul mode qui permet
//   de lire n'importe quel passage (sauter dans une vidéo, miniatures) sans tout
//   télécharger. AES-256 est déjà résistant aux ordinateurs quantiques (Grover ne
//   fait que diviser la clé effective à 128 bits).
// - La clé maîtresse est aléatoire. Dans l'index (sauvegardé dans le canal) on ne
//   stocke qu'elle, « emballée » avec le mot de passe de l'utilisateur :
//     * Compatible  : scrypt + AES-256-GCM (format historique, toujours lisible)
//     * Renforcé    : Argon2id + AES-256-GCM (recommandé)
//     * Post-quantique : Argon2id + AES-256-GCM + ML-KEM-768 (FIPS 203)
//       L'enveloppe est hybride : il faut à la fois le mot de passe ET la clé
//       ML-KEM pour retrouver la clé maîtresse.
// - Sur ce PC, la clé maîtresse est gardée chiffrée par Windows (DPAPI).
const crypto = require('crypto');

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const ARGON2 = { parallelism: 1, tagLength: 32, memory: 64 * 1024, passes: 3 };

/** Profils proposés dans l'interface. Les identifiants restent stables (index). */
const PERFIS = {
  compat: { nom: 'Compatible', kdf: 'scrypt', pq: false, detail: 'scrypt + AES-256-GCM' },
  renforce: { nom: 'Renforcé', kdf: 'argon2id', pq: false, detail: 'Argon2id + AES-256-GCM' },
  pq: { nom: 'Post-quantique hybride', kdf: 'argon2id', pq: true, detail: 'Argon2id + AES-256-GCM + ML-KEM-768' },
};
const PERFIL_PADRAO = 'renforce';

function derivar(senha, sal, kdf) {
  const s = String(senha).normalize('NFC');
  if (kdf === 'argon2id') {
    return Buffer.from(crypto.argon2Sync('argon2id', {
      message: Buffer.from(s, 'utf8'), nonce: sal,
      parallelism: ARGON2.parallelism, tagLength: ARGON2.tagLength,
      memory: ARGON2.memory, passes: ARGON2.passes,
    }));
  }
  return crypto.scryptSync(s, sal, 32, SCRYPT);
}

/** Empreinte courte de la clé (ne révèle rien) : vérifier que la clé locale est la bonne. */
const idChave = (k) => crypto.createHash('sha256').update(Buffer.concat([Buffer.from('skycloud-id'), k])).digest('hex').slice(0, 16);

function gcmCifrar(chave, texto) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const d = Buffer.concat([c.update(texto), c.final()]);
  return { iv: iv.toString('base64'), d: d.toString('base64'), tag: c.getAuthTag().toString('base64') };
}
function gcmAbrir(chave, o) {
  const d = crypto.createDecipheriv('aes-256-gcm', chave, Buffer.from(o.iv, 'base64'));
  d.setAuthTag(Buffer.from(o.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(o.d, 'base64')), d.final()]);
}

const hkdf = (ss, info) => Buffer.from(crypto.hkdfSync('sha256', Buffer.from(ss), Buffer.alloc(0), info, 32));

/** Crée la clé maîtresse et l'enveloppe qui part dans l'index. */
async function criarCofre(senha, perfil = PERFIL_PADRAO) {
  const chave = crypto.randomBytes(32);
  return { chave, cofre: await embrulhar(chave, senha, perfil) };
}

/**
 * Emballe la clé maîtresse avec le mot de passe.
 * @param {Buffer} chave
 * @param {string} senha
 * @param {string} perfil 'compat' | 'renforce' | 'pq'
 */
async function embrulhar(chave, senha, perfil = PERFIL_PADRAO) {
  if (!senha || String(senha).length < 6) throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
  const p = PERFIS[perfil] || PERFIS[PERFIL_PADRAO];
  const sal = crypto.randomBytes(16);
  const kek = derivar(senha, sal, p.kdf);
  const g = gcmCifrar(kek, chave);
  const cofre = {
    v: 2, id: idChave(chave), kdf: p.kdf, pq: false,
    sal: sal.toString('base64'), iv: g.iv, chave: g.d, tag: g.tag, at: Date.now(),
  };
  if (p.pq) await adicionarPQ(cofre, chave, kek);
  return cofre;
}

/** Ajoute l'enveloppe hybride ML-KEM-768 (clé publique + clé privée protégée par le mot de passe). */
async function adicionarPQ(cofre, chave, kek) {
  const kp = await crypto.subtle.generateKey({ name: 'ML-KEM-768' }, true, ['encapsulateBits', 'decapsulateBits']);
  const pk = Buffer.from(await crypto.subtle.exportKey('spki', kp.publicKey));
  const sk = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
  const { ciphertext, sharedKey } = await crypto.subtle.encapsulateBits({ name: 'ML-KEM-768' }, kp.publicKey);
  const pqChave = hkdf(sharedKey, 'skycloud-pq-wrap');
  cofre.pq = {
    alg: 'ML-KEM-768',
    ct: Buffer.from(ciphertext).toString('base64'),
    pk: pk.toString('base64'),
    k: gcmCifrar(pqChave, chave),      // clé maîtresse emballée par le secret ML-KEM
    sk: gcmCifrar(kek, sk),            // clé privée ML-KEM protégée par le mot de passe
  };
}

/** Ouvre l'enveloppe avec le mot de passe. Mot de passe faux = erreur. */
async function abrirCofre(cofre, senha) {
  if (!cofre || !cofre.sal || !cofre.iv || !cofre.chave || !cofre.tag) {
    throw Object.assign(new Error('Coffre de chiffrement invalide.'), { code: 'COFRE' });
  }
  try {
    const kek = derivar(senha, Buffer.from(cofre.sal, 'base64'), cofre.kdf || 'scrypt');
    const chave = gcmAbrir(kek, { iv: cofre.iv, d: cofre.chave, tag: cofre.tag });
    if (cofre.pq) {
      const sk = await crypto.subtle.importKey('pkcs8', gcmAbrir(kek, cofre.pq.sk), { name: 'ML-KEM-768' }, true, ['decapsulateBits']);
      const ss = await crypto.subtle.decapsulateBits({ name: 'ML-KEM-768' }, sk, Buffer.from(cofre.pq.ct, 'base64'));
      const chave2 = gcmAbrir(hkdf(ss, 'skycloud-pq-wrap'), cofre.pq.k);
      if (chave.length !== chave2.length || !crypto.timingSafeEqual(chave, chave2)) throw new Error('enveloppe incohérente');
    }
    return chave;
  } catch (e) {
    if (e.code === 'SENHA') throw e;
    throw Object.assign(new Error('Mot de passe de chiffrement incorrect.'), { code: 'SENHA' });
  }
}

/** Profil lisible d'un coffre (pour l'interface). */
function perfilDe(cofre) {
  if (!cofre) return null;
  if (cofre.pq) return 'pq';
  return cofre.kdf === 'argon2id' ? 'renforce' : 'compat';
}

/** Compteur du CTR AES au bloc contenant 'offset'. */
function contador(iv, offset) {
  const n = (BigInt('0x' + iv.toString('hex')) + BigInt(Math.floor(offset / 16))) % (1n << 128n);
  return Buffer.from(n.toString(16).padStart(32, '0'), 'hex');
}

/** Chiffre/déchiffre (même opération en CTR) un passage commençant au byte 'offset'. */
function aplicarCTR(chave, ivB64, offset, buf) {
  const iv = Buffer.from(ivB64, 'base64');
  const d = crypto.createDecipheriv('aes-256-ctr', chave, contador(iv, offset));
  const pular = offset % 16;
  if (pular) d.update(Buffer.alloc(pular));
  return d.update(buf);
}

/** Chiffreur en flux pour un nouvel envoi. */
function novoCifrador(chave) {
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-256-ctr', chave, iv);
  return { iv: iv.toString('base64'), cifrar: (b) => c.update(b) };
}

module.exports = {
  PERFIS, PERFIL_PADRAO, idChave, criarCofre, embrulhar, abrirCofre, perfilDe,
  aplicarCTR, novoCifrador,
};
