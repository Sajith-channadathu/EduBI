@echo off
setlocal
cd /d "%~dp0"
title EduBI - Schedule research cycles
echo Creating three daily Windows Task Scheduler tasks (07:00, 12:30 and 18:30, laptop time).
echo They run in simulation mode and skip when automation is paused in the admin.
echo.
schtasks /Create /F /SC DAILY /ST 07:00 /TN "EduBI research cycle - morning" /TR "\"%~dp0Run-Research-Cycle.bat\" morning"
schtasks /Create /F /SC DAILY /ST 12:30 /TN "EduBI research cycle - midday" /TR "\"%~dp0Run-Research-Cycle.bat\" midday"
schtasks /Create /F /SC DAILY /ST 18:30 /TN "EduBI research cycle - evening" /TR "\"%~dp0Run-Research-Cycle.bat\" evening"
echo.
echo Done. To remove them, run Remove-Research-Schedule.bat.
pause
