@echo off
setlocal
cd /d "%~dp0"
title ValoTune
set "ZIP=electron.zip"
set "SUM=995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3"
if not exist "app\main.js" goto unzip
if exist "ValoTune\ValoTune.exe" goto sync
echo Dang tai Electron tu GitHub, vui long doi...
curl.exe -fL --retry 3 -o "%ZIP%" "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip"
if errorlevel 1 goto neterr
echo Dang kiem tra file...
certutil -hashfile "%ZIP%" SHA256 | findstr /i "%SUM%" >nul
if errorlevel 1 goto badsum
echo Dang giai nen...
if exist "ValoTune.tmp" rmdir /s /q "ValoTune.tmp"
mkdir "ValoTune.tmp"
tar.exe -xf "%ZIP%" -C "ValoTune.tmp"
if errorlevel 1 goto ziperr
if exist "ValoTune.tmp\resources\default_app.asar" del "ValoTune.tmp\resources\default_app.asar"
xcopy "app" "ValoTune.tmp\resources\app\" /e /i /q /y >nul
if errorlevel 1 goto ziperr
ren "ValoTune.tmp\electron.exe" "ValoTune.exe"
ren "ValoTune.tmp" "ValoTune"
if not exist "ValoTune\ValoTune.exe" goto ziperr
del "%ZIP%"
goto run
:sync
echo Dang cap nhat...
xcopy "app" "ValoTune\resources\app\" /e /i /q /y >nul
if errorlevel 1 goto ziperr
:run
start "" "ValoTune\ValoTune.exe"
exit /b 0
:unzip
echo Hay giai nen toan bo file zip truoc (chuot phai, Extract All), roi mo lai file nay.
goto end
:neterr
echo Khong tai duoc. Kiem tra mang roi chay lai.
goto end
:badsum
echo File tai ve bi loi. Hay chay lai.
goto end
:ziperr
echo Khong giai nen hoac chep file duoc. Kiem tra dung luong o dia va phan mem diet virus.
:end
pause
exit /b 1
