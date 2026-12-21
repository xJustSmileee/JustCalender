@echo off
setlocal
cd /d "%~dp0"
title JustCalender bauen
set "KEYDIR=C:\AndroidTools\JustCalender-Schluessel"
set "NEWKEY="
if exist "keystore.properties" goto build
if exist "%KEYDIR%\keystore.properties" goto build
if exist "projekt\keystore.properties" goto build
echo.
echo  Es wurde noch kein Schluessel fuer JustCalender gefunden.
echo  Beim ersten Mal ist das normal: dann N druecken.
echo  Hast du JustCalender schon auf dem Handy? Dann A druecken und
echo  zuerst den gesicherten Schluessel in diesen Ordner kopieren:
echo  %KEYDIR%
echo.
choice /c AN /m "A = Abbrechen, N = Neuer Schluessel"
if errorlevel 2 (set "NEWKEY=-NewKey") else (exit /b 1)
:build
call "projekt\build_apk.bat" nopause %NEWKEY%
if errorlevel 1 (
  echo.
  echo  FEHLER: Die APK wurde nicht gebaut. Bitte die letzten Zeilen kopieren und schicken.
  if /i not "%~1"=="nopause" pause
  exit /b 1
)
move /y "projekt\app\build\outputs\apk\release\app-release.apk" "JustCalender.apk" >nul
if errorlevel 1 exit /b 1
echo.
echo  FERTIG: JustCalender.apk liegt in diesem Ordner.
if /i not "%~1"=="nopause" (
  explorer /select,"%~dp0JustCalender.apk"
  pause
)
exit /b 0
