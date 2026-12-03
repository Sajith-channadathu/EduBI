@echo off
setlocal
cd /d "%~dp0"
title EduBI - Reset database
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
echo This deletes the EduBI database and creates an empty one. Make a backup first.
node scripts\local\setup.mjs --reset
pause
