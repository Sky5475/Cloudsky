# Publie CloudSky sur GitHub : le code, le README et, sur la page Releases, l'installateur et la
# version portable avec des NOMS FIXES (CloudSky-Installateur.exe / CloudSky-Portable.exe). Ainsi le lien
#   https://github.com/<compte>/CloudSky/releases/latest/download/CloudSky-Installateur.exe
# pointe toujours vers la version la plus récente.
# Utilisation : lancez build.bat, puis :  .\publicar-github.ps1
param([string]$Repo = "cloudsky")
$ErrorActionPreference = "Continue"   # gh écrit des avertissements sur stderr ; PowerShell 5.1 le traiterait comme une erreur
Set-Location $PSScriptRoot

$Versao = (Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
$inst = "dist\CloudSky-$Versao-installateur.exe"
$port = "dist\CloudSky-$Versao-portable.exe"
if (-not (Test-Path $inst) -or -not (Test-Path $port)) { "Les .exe de la version $Versao sont absents de dist\ (lancez build.bat)"; exit 1 }

# sécurité : la clé de l'application et les données de connexion ne vont jamais dans le dépôt
$padraoProibido = 'chave-api\.dat$|chave-local\.bin$|(^|/)config\.json(\.bak|\.tmp)?$|indice.*\.json$|miniaturas.*\.json$|\.session$|dados/|TeleDisco-dados/|CloudSky-dados/|registro\.log$'
$proibidos = git ls-files 2>$null | Select-String -Pattern $padraoProibido
if ($proibidos) { "ARRÊT : fichier sensible suivi par git : $proibidos"; exit 1 }

gh auth status | Out-Null
$login = gh api user --jq .login
$id = gh api user --jq .id
"Compte : $login  |  version $Versao"

if (-not (Test-Path ".git")) { git init -b main | Out-Null }
git config user.name "Xerife Tech"
git config user.email "$id+$login@users.noreply.github.com"   # e-mail privé GitHub
git add -A
$proibidos = git diff --cached --name-only | Select-String -Pattern $padraoProibido
if ($proibidos) { "ARRÊT : fichier sensible dans le commit : $proibidos"; exit 1 }
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { git commit -q -m "CloudSky $Versao" -m "Envoi direct sans cache sur le disque C:, nettoyage de l'ancien cache, chiffrement facultatif avec profils (Argon2id, post-quantique ML-KEM-768), planification de la synchronisation, taille et dossier du cache au choix, connexion enregistrée plus robuste et avertissement de version bêta." }

$desc = "Transformez Telegram en disque illimité sous Windows : une unité dans l'Explorateur, connexion par QR code, dossiers transformés en canaux privés, synchronisation et plusieurs PC. Gratuit et en français. Créé par Xerife Tech."
$existe = gh repo view "$login/$Repo" --json name 2>$null
if (-not $existe) {
    gh repo create "$login/$Repo" --public --source . --remote origin --description $desc --homepage "https://www.youtube.com/@xerifetech"
} elseif (-not (git remote 2>$null | Select-String origin)) {
    git remote add origin "https://github.com/$login/$Repo.git"
}
git push -u origin main

gh repo edit "$login/$Repo" --add-topic telegram --add-topic windows --add-topic cloud-storage --add-topic virtual-drive --add-topic electron --add-topic rclone --add-topic winfsp --add-topic backup --add-topic french --add-topic pqc

# copies aux noms fixes pour la Release
$tmp = Join-Path $env:TEMP "CloudSky-release"
New-Item -ItemType Directory -Force $tmp | Out-Null
$a1 = Join-Path $tmp "CloudSky-Installateur.exe"; $a2 = Join-Path $tmp "CloudSky-Portable.exe"
Copy-Item $inst $a1 -Force
Copy-Item $port $a2 -Force

$notas = @"
## CloudSky $Versao (bêta)

> [!WARNING]
> **Version bêta : testez avec des fichiers que vous pouvez perdre.** CloudSky est encore en phase de test et peut contenir des erreurs que personne n'a encore trouvées. **Ne mettez que ce que vous accepteriez de perdre :** pas de photos de famille, de documents personnels ni l'unique copie de quoi que ce soit. Gardez aussi ailleurs ce qui est important.

Transformez Telegram en **disque illimité** sous Windows : une lettre de lecteur dans l'Explorateur de fichiers, avec tout stocké dans un canal privé de votre propre compte.

**Téléchargements :**
- **CloudSky-Installateur.exe :** s'installe avec un raccourci, démarre avec Windows et installe WinFsp.
- **CloudSky-Portable.exe :** fonctionne sans installation ; conserve les données dans le dossier CloudSky-dados à côté du .exe.

Windows 10 et 11 (64 bits). Connexion par **QR code** ou par téléphone, et la connexion reste enregistrée.

**Points forts :** unité dans l'Explorateur sans limite de taille (les gros fichiers sont découpés en parties), synchronisation des Messages enregistrés, groupes et canaux classés par type, dossiers transformés en canaux privés (et canaux créés sur le téléphone transformés en dossiers), plusieurs ordinateurs avec la même unité, icônes et miniatures préchargées en arrière-plan.

**Nouveautés de la ${Versao} :**
- **Envoi direct (sans remplir le disque C:) :** lors d'une copie vers l'unité, le fichier part directement vers Telegram, sans copie temporaire ni cache sur le disque. La copie avance au rythme réel de l'envoi (cela peut prendre plus de temps). Si vous préférez la copie rapide, choisissez **Options › Avec cache sur le disque**, avec la taille et le dossier du cache (éventuellement sur un autre disque).
- **Nettoyage automatique :** les versions précédentes laissaient d'anciens dossiers de cache oubliés sur le disque (dans un test, plus de 40 Go). Ils sont maintenant supprimés automatiquement au montage de l'unité (sauf ceux qui ont un envoi en cours).
- **Chiffrement facultatif, dans un onglet dédié :** chaque fichier est chiffré sur votre PC (AES-256-CTR) avant de partir vers Telegram. Là-bas il ne reste qu'un fichier brouillé au nom aléatoire : personne ne l'ouvre, pas même Telegram. Seul CloudSky l'ouvre, avec votre compte et votre mot de passe. Le choix du profil protège la clé : **Renforcé** (Argon2id + AES-256-GCM, recommandé), **Compatible** (scrypt, vieil ordinateur) ou **Post-quantique hybride** (Argon2id + AES-256-GCM + ML-KEM-768, norme NIST FIPS 203). Désactivé par défaut.
- **Planification de la synchronisation :** toutes les 5 minutes jusqu'à une fois par jour, ou chaque jour à l'heure de votre choix.
- **Cache de prévisualisation de taille réglable** (désactivé jusqu'à 10 Go ; 1 Go par défaut).
- **Connexion enregistrée encore plus robuste :** copie de sécurité de la configuration et la connexion n'est pas perdue si Windows échoue une fois à l'ouvrir.
- **Gros fichiers :** un fichier de 100 Go est découpé en parties d'environ 1,5 Go et envoyé sans saturer la mémoire.
- Corrections : le préchargeur de miniatures ne répète plus un fichier bloqué ; remplacer un fichier pendant sa lecture ne casse plus la lecture ; journal de chaque envoi avec taille et durée.

Si Windows affiche « Windows a protégé votre ordinateur », cliquez sur **Informations complémentaires › Exécuter quand même** (le programme n'a pas de signature numérique payante).

Créé par **Xerife Tech** · https://www.youtube.com/@xerifetech
"@
$tag = "v$Versao"

gh release view $tag --repo "$login/$Repo" 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { gh release upload $tag $a1 $a2 --repo "$login/$Repo" --clobber; $nf = Join-Path $tmp "notas.md"; [IO.File]::WriteAllText($nf, $notas, (New-Object Text.UTF8Encoding $false)); gh release edit $tag --repo "$login/$Repo" --notes-file $nf }
else { $nf = Join-Path $tmp "notas.md"; [IO.File]::WriteAllText($nf, $notas, (New-Object Text.UTF8Encoding $false)); gh release create $tag $a1 $a2 --repo "$login/$Repo" --title "CloudSky $Versao (bêta)" --notes-file $nf --latest }
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

"PRÊT : https://github.com/$login/$Repo"
"RELEASE : https://github.com/$login/$Repo/releases/tag/$tag"
"LIEN1 : https://github.com/$login/$Repo/releases/latest/download/CloudSky-Installateur.exe"
"LIEN2 : https://github.com/$login/$Repo/releases/latest/download/CloudSky-Portable.exe"
