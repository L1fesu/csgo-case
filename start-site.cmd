@echo off
setlocal
cd /d "%~dp0"

powershell.exe -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -WindowStyle Hidden -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File','%~dp0tools\serve.ps1') -WorkingDirectory '%~dp0' }"

timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:4173/"
endlocal
