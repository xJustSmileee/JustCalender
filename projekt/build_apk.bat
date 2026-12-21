@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\tools.ps1" %2
if errorlevel 1 goto fail
call ".\build-env.bat"
call "%NYX_GRADLE%" assembleRelease --console=plain "-PnyxAgp=%NYX_AGP%" "-PnyxKotlin=%NYX_KOTLIN%" "-PnyxSdk=%NYX_SDK%"
set "RC=%ERRORLEVEL%"
call "%NYX_GRADLE%" --stop >nul 2>&1
if not "%RC%"=="0" goto fail
if /i not "%~1"=="nopause" pause
exit /b 0
:fail
if /i not "%~1"=="nopause" pause
exit /b 1
