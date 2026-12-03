@echo off
setlocal
cd /d "%~dp0"
title EduBI - Install
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
echo Installing EduBI (local application)...
echo.
node -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)" || (echo Node.js 20 or newer is needed. & pause & exit /b 1)
echo Step 1 of 3: installing program files (needs internet, a few minutes)...
call npm ci --no-audit --no-fund || call npm install --no-audit --no-fund || (echo Installing program files failed. & pause & exit /b 1)
echo.
echo Step 2 of 3: creating the EduBI database in PostgreSQL...
node scripts\local\setup.mjs || (pause & exit /b 1)
echo.
echo Step 3 of 3: building the application...
set EDUBI_TARGET=local
call npx next build || (echo Build failed. & pause & exit /b 1)
echo %date% %time%> .next\edubi-local-build
echo.
echo EduBI is installed. Double-click Start-EduBI.bat to open it.
pause
