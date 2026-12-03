@echo off
setlocal
cd /d "%~dp0"
title EduBI - Running (close this window to stop)
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
node scripts\local\start.mjs %*
pause
