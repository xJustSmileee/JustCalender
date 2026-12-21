@echo off
setlocal
title JustCalender Update
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0projekt\scripts\update.ps1"
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
