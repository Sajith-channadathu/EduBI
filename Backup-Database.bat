@echo off
setlocal
cd /d "%~dp0"
title EduBI - Backup
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
node scripts\local\backup.mjs
echo.
echo Backups are in the backups folder. They contain private enquiries: keep them safe.
pause
