@echo off
setlocal
cd /d "%~dp0"
title EduBI - Research cycle
where node >nul 2>nul || (echo Node.js is not installed. Install Node.js 20 LTS or newer from https://nodejs.org and run this again. & pause & exit /b 1)
rem Simulation mode (no cost). For Task Scheduler pass the slot, e.g. Run-Research-Cycle.bat morning
set SLOT=%1
if "%SLOT%"=="" set SLOT=manual
node scripts\local\run-cycle.mjs --provider simulation --slot %SLOT%
if "%1"=="" pause
