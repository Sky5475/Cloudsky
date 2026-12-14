; Installe WinFsp avec CloudSky (nécessaire pour l'unité sans limite de taille).
; Ne l'installe que s'il n'est pas déjà présent. Windows demande l'autorisation administrateur pour WinFsp.
!macro customInstall
  IfFileExists "$PROGRAMFILES32\WinFsp\bin\winfsp-x64.dll" cloudsky_winfsp_ok 0
  IfFileExists "$PROGRAMFILES64\WinFsp\bin\winfsp-x64.dll" cloudsky_winfsp_ok 0
  IfFileExists "$INSTDIR\resources\vendor\winfsp.msi" 0 cloudsky_winfsp_ok
    DetailPrint "Installation de WinFsp (composant de l'unité de disque)…"
    ExecWait '"$SYSDIR\msiexec.exe" /i "$INSTDIR\resources\vendor\winfsp.msi" /passive /norestart' $0
    DetailPrint "WinFsp : code $0"
  cloudsky_winfsp_ok:
!macroend
