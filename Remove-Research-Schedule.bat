@echo off
setlocal
cd /d "%~dp0"
title EduBI - Remove schedule
schtasks /Delete /F /TN "EduBI research cycle - morning"
schtasks /Delete /F /TN "EduBI research cycle - midday"
schtasks /Delete /F /TN "EduBI research cycle - evening"
pause
