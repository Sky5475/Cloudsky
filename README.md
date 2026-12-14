<p align="center">
  <img src="assets/icon.png" width="128" alt="Logo de CloudSky">
</p>

<h1 align="center">CloudSky</h1>

<p align="center">
  <b>Transformez Telegram en disque illimité sous Windows.</b><br>
  Une lettre de lecteur dans l'Explorateur de fichiers (ex. : <code>T:</code>), avec tout stocké dans un canal privé de votre propre compte Telegram.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.10.0%20b%C3%AAta-22E1FF?style=for-the-badge" alt="Version 0.10.0 bêta">
  <img src="https://img.shields.io/badge/statut-en%20test-FF4D7D?style=for-the-badge" alt="En test">
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-2B2B2B?style=for-the-badge&logo=windows" alt="Windows 10 et 11">
  <img src="https://img.shields.io/badge/langue-fr--FR-3DFF9A?style=for-the-badge" alt="Français">
  <img src="https://img.shields.io/badge/prix-gratuit-FFD34D?style=for-the-badge" alt="Gratuit">
</p>

<p align="center">
  <a href="../../releases/latest/download/CloudSky-Installateur.exe"><b>⬇ Télécharger l'installateur</b></a> &nbsp;·&nbsp;
  <a href="../../releases/latest/download/CloudSky-Portable.exe"><b>⬇ Télécharger la version portable</b></a> &nbsp;·&nbsp;
  <a href="https://www.youtube.com/@xerifetech">▶ Chaîne Xerife Tech</a>
</p>

> [!WARNING]
> ### ⚠️ Version bêta : testez avec des fichiers que vous pouvez perdre
> CloudSky en est encore à ses premiers pas. C'est l'une des **premières versions** et elle **est encore en phase de test**, elle peut donc contenir des erreurs que personne n'a encore trouvées.
>
> **Règle d'or : ne mettez ici que ce que vous accepteriez de perdre.** Pas de photos de famille, de documents personnels, de travaux ou l'unique sauvegarde de quoi que ce soit. Testez avec des copies et des fichiers sans importance, et gardez aussi ailleurs ce qui est important.
>
> Utilisez, testez, dites ce que vous en pensez et aidez à le rendre prêt pour le quotidien. Quand il sortira de la bêta, cet avertissement disparaîtra.

![CloudSky : Telegram devient un disque illimité sur votre PC](docs/imagens/00-capa.png)

---

## Sommaire
- [Qu'est-ce que c'est](#quest-ce-que-cest)
- [Téléchargement et installation](#téléchargement-et-installation)
- [Fonctionnalités](#fonctionnalités)
- [Visite en images](#visite-en-images)
- [Comment ça marche à l'intérieur](#comment-ça-marche-à-lintérieur)
- [Clé officielle Telegram (API)](#clé-officielle-telegram-api)
- [Questions fréquentes](#questions-fréquentes)
- [Compiler à partir du code](#compiler-à-partir-du-code)
- [Structure du projet](#structure-du-projet)
- [Sécurité et confidentialité](#sécurité-et-confidentialité)
- [Licence et crédits](#licence-et-crédits)

---

## Qu'est-ce que c'est

**CloudSky** monte Telegram comme une **unité de disque** sous Windows. Après la connexion, l'unité **CloudSky (T:)** apparaît dans l'Explorateur, comme une clé USB : vous copiez, ouvrez, renommez et supprimez des fichiers normalement. En coulisses, chaque fichier devient un message dans le canal privé **CloudSky**, créé automatiquement dans votre compte.

Telegram ne limite pas l'espace total que vous stockez, seulement la taille de chaque fichier (2 Go). CloudSky découpe automatiquement les fichiers plus gros en parties, donc pour vous c'est un **espace illimité, sans limite de taille**.

![Écran principal avec l'unité T: montée, 7 085 fichiers, 45 dossiers et des transferts en cours](docs/imagens/01-unidade-montada.png)

## Téléchargement et installation

| Fichier | Pour qui |
|---|---|
| [**CloudSky-Installateur.exe**](../../releases/latest/download/CloudSky-Installateur.exe) | S'installe avec un raccourci, démarre avec Windows et installe déjà WinFsp |
| [**CloudSky-Portable.exe**](../../releases/latest/download/CloudSky-Portable.exe) | Fonctionne sans installation ; garde les données dans le dossier `CloudSky-dados` à côté de l'.exe |

1. Téléchargez l'un des fichiers ci-dessus (ou voyez toutes les versions dans [Releases](../../releases)).
2. Si « Windows a protégé votre ordinateur » apparaît, cliquez sur **Informations complémentaires › Exécuter quand même** (le programme n'a pas de signature numérique payante).
3. Si Windows demande la permission d'installer **WinFsp** (le pilote qui crée la lettre de lecteur), cliquez sur **Oui**.
4. Scannez le QR Code avec le Telegram du téléphone. C'est prêt : l'unité apparaît toute seule.

**Configuration requise :** Windows 10 ou 11 (64 bits) et un compte Telegram.

## Fonctionnalités

- **Connexion facile :** QR Code (par défaut) ou numéro de téléphone, avec prise en charge de la vérification en deux étapes. Aucun compte à créer ni clé à configurer.
- **Connexion enregistrée :** se connecte seule à l'ouverture et après un redémarrage du PC ; sans internet, elle continue d'essayer sans perdre la connexion.
- **Unité dans l'Explorateur :** lettre de votre choix, montée automatiquement.
- **Envoi direct, sans remplir le disque C: (nouveau) :** lors d'une copie vers l'unité, le fichier part directement vers Telegram, sans copie temporaire ni cache sur votre disque. Cela peut prendre plus de temps, mais n'occupe pas d'espace. Qui préfère peut activer le mode **Avec cache sur le disque** (copie rapide et édition directe des fichiers) et choisir la taille et le dossier du cache, y compris sur un autre disque.
- **Chiffrement facultatif (nouveau) :** en l'activant dans le nouvel onglet **Chiffrement**, chaque fichier est chiffré sur votre PC (AES-256) avant de partir vers Telegram. Là-bas il ne reste qu'un fichier brouillé au nom aléatoire : personne ne l'ouvre, pas même Telegram. Seul CloudSky l'ouvre, avec votre compte et votre mot de passe.
- **Sauvegarde automatique de vos dossiers (nouveau) :** choisissez un dossier de votre PC (Documents, Photos, un disque entier…) et CloudSky le copie dans l'unité, puis n'envoie ensuite que les fichiers **nouveaux ou modifiés**. Un sous-dossier par PC, fréquence réglable, suppression synchronisée en option. Fonctionne même sans WinFsp, et chiffre les fichiers si le chiffrement est activé.
- **Planification de la synchronisation (nouveau) :** synchronisez toutes les 5 minutes jusqu'à une fois par jour, ou chaque jour à l'heure de votre choix.
- **Fichiers de toute taille :** découpés en parties allant jusqu'à 2 Go sans que vous vous en aperceviez.
- **Déplacer, renommer et copier sans rien renvoyer :** seul l'index change.
- **Synchroniser ce qui est déjà dans Telegram :** importe des fichiers des Messages enregistrés, groupes et canaux, organisés en Photos, Vidéos, Musiques, Documents, Programmes, Compressés et Autres, sans occuper d'espace supplémentaire.
- **Dossiers = canaux privés :** chaque dossier créé dans l'unité devient un canal privé, et chaque canal privé créé sur mobile devient un dossier. Fonctionne dans les deux sens, y compris le renommage.
- **Plusieurs ordinateurs :** connectez-vous avec le même compte sur un autre PC et l'unité apparaît à l'identique ; les changements sont fusionnés, sans qu'un PC n'efface le travail de l'autre.
- **Icônes et miniatures rapides :** cache de chargement (vous choisissez la taille, de désactivé à 10 Go) et préchargement en arrière-plan des miniatures de photos, vidéos, PDF, documents et des icônes de programmes.
- **Zone de notification :** fermer la fenêtre ne démonte pas l'unité ; l'app reste discrètement en marche.
- **Journal dans un fichier** (`registro.log`) pour le diagnostic.

## Sauvegarde automatique

Ouvrez l'onglet **Sauvegarde**, choisissez un dossier de votre PC et cliquez sur **Enregistrer**. C'est tout :

1. La première sauvegarde envoie le contenu du dossier en gardant l'arborescence.
2. Les sauvegardes suivantes sont **incrémentales** : seuls les fichiers nouveaux ou modifiés partent vers Telegram.
3. Chaque ordinateur reçoit son propre sous-dossier (`Sauvegardes\Nom-du-PC`), donc deux PC ne se mélangent jamais.
4. Vous pouvez lancer une sauvegarde à tout moment avec **Sauvegarder maintenant**, même si la planification est désactivée.

La sauvegarde passe directement par l'unité CloudSky : elle ne nécessite pas WinFsp et n'occupe pas le disque C:.

## Visite en images

| | |
|---|---|
| ![Connexion par QR Code](docs/imagens/02-login-qr-code.png) | ![Connexion par téléphone](docs/imagens/03-login-telefone.png) |
| **Connexion par QR Code :** Telegram › Paramètres › Appareils › Connecter un appareil. | **Connexion par téléphone :** code via l'app Telegram ou SMS. |
| ![Connexion enregistrée](docs/imagens/04-login-salvo.png) | ![Conversations à synchroniser](docs/imagens/05-sincronizar-conversas.png) |
| **Connexion enregistrée :** les fois suivantes, se connecte seule. | **Synchroniser :** choisissez d'où importer vos fichiers. |
| ![Dossiers transformés en canaux privés](docs/imagens/06-pastas-canais.png) | ![Options de cache et miniatures](docs/imagens/07-opcoes-miniaturas.png) |
| **Dossiers = canaux privés**, avec « Ramener ». | **Options :** taille du cache, dossier du cache et miniatures. |
| ![Envoi direct ou avec cache](docs/imagens/10-opcoes-envio-direto.png) | ![Chiffrement facultatif](docs/imagens/11-opcoes-criptografia.png) |
| **Envoi direct :** la copie part directement vers Telegram, sans cache sur le C:. | **Chiffrement facultatif :** ne s'ouvre qu'avec votre mot de passe. |
| ![Planification de la synchronisation](docs/imagens/12-sincronizar-agenda.png) | ![Journal de ce que fait le programme](docs/imagens/08-registro.png) |
| **Planification :** à intervalle régulier ou chaque jour à l'heure choisie. | **Journal :** tout ce que fait le programme. |

> Les images utilisent des données d'exemple.

## Comment ça marche à l'intérieur

![Schéma : Explorateur, unité locale avec rclone et WinFsp, moteur CloudSky et canal privé dans Telegram](docs/imagens/09-como-funciona.png)

```
Explorateur Windows ──► T: (WinFsp + rclone ; envoi direct, sans cache sur le disque)
                              │ WebDAV sur 127.0.0.1 (port aléatoire + jeton)
                              ▼
                     serveur propre (src/webdav.js)
                       │ index : dossiers/fichiers → messages   (src/index-store.js)
                       ▼
                     Telegram — canal privé « CloudSky »   (src/telegram.js, GramJS/MTProto)
```

- Chaque fichier devient un message (document) dans le canal privé ; au-delà de 1,9 Go, il est découpé en parties.
- **Envoi en flux :** les octets que Windows copie sont envoyés à Telegram par morceaux de 512 Ko, plusieurs à la fois, sans fichier temporaire. Ce n'est qu'après confirmation de Telegram que le fichier entre dans l'index.
- **Chiffrement (facultatif) :** AES-256-CTR par fichier, avec une clé maîtresse aléatoire. L'index ne contient que la clé « emballée » par votre mot de passe (Argon2id/scrypt + AES-256-GCM, avec option post-quantique ML-KEM-768) ; sur le PC, elle est protégée par Windows (DPAPI). Le mode CTR permet d'ouvrir n'importe quel morceau (vidéo, miniature) sans télécharger le fichier entier.
- L'**index** se trouve dans `dados\indice.json` et aussi dans le canal (message épinglé). Sur un PC neuf, l'app trouve le canal et restaure l'index ; avec deux PC, les index sont fusionnés en 3 voies.
- Lecture à la demande : ouvrir une vidéo ne télécharge pas le fichier entier. Pour les icônes et miniatures, seul le début du fichier est lu (et le morceau de l'icône dans les `.exe`).
- Le serveur local n'accepte que les connexions depuis `127.0.0.1` avec un jeton aléatoire à chaque montage.

## Clé officielle Telegram (API)

CloudSky est construit sur l'**API officielle de Telegram**, la même que Telegram met publiquement à disposition des développeurs pour créer des applications (c'est ainsi qu'existent les clients alternatifs, les bots et les outils de sauvegarde).

Pour utiliser cette API, Telegram exige que chaque application soit **enregistrée** sur le portail officiel des développeurs, [my.telegram.org](https://my.telegram.org) (*API development tools*). À l'enregistrement, Telegram fournit à l'application une clé propre, composée de deux valeurs :

| Valeur | Ce que c'est |
|---|---|
| `api_id` | numéro qui identifie l'application auprès de Telegram |
| `api_hash` | code secret qui accompagne l'`api_id` |

CloudSky dispose de sa **propre clé officielle**, enregistrée sur my.telegram.org au nom de l'application « CloudSky ». Concrètement, cela signifie que :

- **La connexion est directe et officielle :** le programme dialogue avec les serveurs de Telegram via le protocole officiel (MTProto, via la bibliothèque [GramJS](https://github.com/gram-js/gramjs)), sans aucun serveur intermédiaire.
- **Il ne se fait pas passer pour une autre application :** il n'utilise pas les clés des applications officielles de Telegram (Android, iPhone, Desktop), ce qui est interdit par les conditions et peut entraîner le blocage de comptes.
- **La clé identifie le programme, pas vous :** elle ne donne accès à aucun compte. Chacun se connecte avec son propre compte (QR Code ou code Telegram), et la session créée reste uniquement sur son ordinateur. Sur mobile, dans **Paramètres › Appareils**, la connexion apparaît comme un appareil connecté et peut être fermée à tout moment.
- **Elle est embarquée dans les `.exe` de la page Releases**, c'est pourquoi celui qui télécharge le programme n'a qu'à se connecter, sans rien configurer.

**Pourquoi la clé n'est-elle pas dans ce dépôt ?** Les conditions de l'API demandent à chaque développeur de garder l'`api_hash` de son application secret. Si la clé devenait publique, n'importe qui pourrait l'utiliser dans d'autres programmes, et un usage abusif pourrait pousser Telegram à la bloquer, laissant le CloudSky de tous hors service. C'est pourquoi le fichier `src/chave-api.dat` reste hors de git : celui qui compile à partir du code enregistre sa propre application sur my.telegram.org et enregistre sa clé (voir [Compiler à partir du code](#compiler-à-partir-du-code)).

> CloudSky utilise l'API officielle, mais n'est pas une application faite par Telegram ni affiliée à lui.

## Questions fréquentes

**Est-ce officiel ? Est-ce sûr pour mon compte ?** Le programme utilise l'API officielle de Telegram avec une clé propre, enregistrée sur le portail développeurs de Telegram (voir [Clé officielle Telegram](#clé-officielle-telegram-api)). Ce n'est pas une app Telegram, mais il se connecte de la manière que Telegram permet et documente.

**Est-ce gratuit ?** Oui. L'espace vient de votre compte Telegram, qui est aussi gratuit. Pas besoin de Premium.

**Quelqu'un d'autre que moi voit-il mes fichiers ?** Non. Ils restent dans des canaux privés de votre compte, sans lien public. Le programme n'a pas de serveur propre.

**Si je désinstalle, est-ce que je perds les fichiers ?** Non. Tout reste dans votre Telegram ; réinstallez, connectez-vous avec le même compte et l'unité revient à l'identique.

**À quoi ne sert-il pas ?** Aux fichiers qui changent tout le temps (base de données, jeu installé). Utilisez-le pour stocker et consulter : photos, vidéos, documents, installateurs, cours et sauvegardes.

**Pourquoi la copie vers l'unité est-elle devenue plus lente ?** Depuis la version 0.10, la copie part **directement** vers Telegram, sans passer par un cache sur le disque C:. La barre de copie de Windows affiche la vitesse réelle de l'envoi. Si vous préférez la copie rapide (avec cache sur le disque), choisissez **Options › Avec cache sur le disque**.

**Et si j'oublie le mot de passe du chiffrement ?** Les fichiers chiffrés ne peuvent être récupérés par personne, pas même par Xerife Tech. C'est pourquoi c'est facultatif et désactivé par défaut. Notez le mot de passe en lieu sûr.

**Faut-il WinFsp ?** Il est déjà fourni. Sans lui, l'app utilise le mode natif de Windows, limité à 50 Mo par fichier.

## Compiler à partir du code

Il faut **Node.js 20+** et Windows.

```powershell
git clone https://github.com/XerifeTech-code/cloudsky.git
cd cloudsky
npm install
```

1. **Clé de l'app dans Telegram :** créez une app sur [my.telegram.org](https://my.telegram.org) → *API development tools* et enregistrez votre `api_id`/`api_hash` (chiffré dans `src/chave-api.dat`, qui ne va pas dans le dépôt) :
   ```powershell
   node build/definir-chave.js <api_id> <api_hash>
   ```
   N'utilisez pas les clés des applications officielles de Telegram (c'est contraire aux conditions et peut bloquer des comptes).
2. **Programmes de support** dans `vendor/` (non suivis par le dépôt car binaires) :
   - `vendor/rclone.exe` — [rclone pour Windows 64 bits](https://rclone.org/downloads/) (MIT)
   - `vendor/winfsp.msi` — [WinFsp 2.x](https://github.com/winfsp/winfsp/releases) (GPLv3 avec exception FLOSS)
3. Lancer et générer :
   - `rodar.bat` — ouvre en mode développement
   - `npm test` — tests (le test d'unité réelle a besoin de WinFsp)
   - `build.bat` — génère l'installateur et la version portable dans `dist\`

## Structure du projet

| Dossier / fichier | Ce que c'est |
|---|---|
| `main.js`, `preload.js` | processus principal d'Electron, zone de notification et pont sécurisé avec l'écran |
| `renderer/` | interface (HTML, CSS, JS) |
| `src/engine.js` | relie tout : connexion, index, serveur, montage, synchronisation |
| `src/telegram.js` | connexion à Telegram (GramJS), envoi et lecture par morceaux, cache d'aperçus |
| `src/webdav.js` | serveur WebDAV local qu'utilise l'unité |
| `src/index-store.js` | index des dossiers et fichiers |
| `src/mount.js` | montage avec rclone + WinFsp (ou `net use`) |
| `src/sync.js`, `src/pastas.js` | synchronisation des conversations et dossiers = canaux privés |
| `src/previas.js`, `src/miniaturas.js` | cache de chargement et préchargeur d'icônes/miniatures |
| `src/cifra.js` | chiffrement facultatif des fichiers (coffre de la clé avec mot de passe, AES-256, profils post-quantiques) |
| `test/` | tests automatiques (`npm test`) |
| `build/` | icône, script de l'installateur (WinFsp) et enregistreur de la clé |
| `docs/imagens/` | images de ce README |

Règle de code importante : n'utilisez jamais `fs.*Sync` sur une lettre de lecteur dans le processus principal. C'est lui qui sert les fichiers de l'unité et un appel synchrone bloque tout. Utilisez `fs.promises`.

## Sécurité et confidentialité

- **Chacun utilise son propre compte.** Canal, index et session restent uniquement sur l'ordinateur et le compte de celui qui l'utilise.
- **Session chiffrée par Windows** (DPAPI, via `safeStorage` d'Electron), avec une copie de sauvegarde du fichier de configuration. PC perdu ? Fermez la session sur mobile dans Paramètres › Appareils.
- **Chiffrement facultatif des fichiers** avec votre mot de passe : même Telegram ne peut pas ouvrir le contenu. Le choix du profil protège la clé maîtresse : **Renforcé** (Argon2id 64 Mo + AES-256-GCM, par défaut), **Compatible** (scrypt, vieil ordinateur) ou **Post-quantique hybride** (Argon2id + AES-256-GCM + ML-KEM-768, norme NIST FIPS 203).
- **Le programme ne demande jamais le mot de passe de votre compte**, seulement le code Telegram ou le mot de passe de double authentification, si vous en avez un.
- **Sans télémétrie** et sans serveur Xerife Tech au milieu : le PC parle directement à Telegram.
- **Version bêta :** CloudSky est encore en test. Ne l'utilisez pas comme unique emplacement de vos fichiers importants. Telegram non plus n'a pas été conçu comme service de sauvegarde : gardez une copie de ce qui est irremplaçable à plus d'un endroit.

## Licence et crédits

Gratuit pour un usage personnel et professionnel ; voir [LICENCA.txt](LICENCA.txt). Non affilié à Telegram.

Utilise : [Electron](https://www.electronjs.org/), [GramJS](https://github.com/gram-js/gramjs) (MIT), [rclone](https://rclone.org/) (MIT) et [WinFsp](https://winfsp.dev/) (GPLv3 avec exception FLOSS ; licence dans `vendor/LICENSE-winfsp.txt`).

Créé par **Xerife Tech** · [youtube.com/@xerifetech](https://www.youtube.com/@xerifetech)
