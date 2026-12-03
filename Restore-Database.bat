@echo off
setlocal
cd /d "%~dp0"
title EduBI - Restore
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
echo Close EduBI (the Start-EduBI window) before restoring.
echo.
node scripts\local\restore.mjs %*
pause
