@echo off
rem Put this file in the RelaeWerks folder next to start-relaewerks.cmd.
set ROOT=%~dp0

echo Closing frontend and tunnel windows...
taskkill /fi "WINDOWTITLE eq RelaeWerks frontend*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq RelaeWerks tunnel*" /t /f >nul 2>&1

echo Stopping backend...
cd /d "%ROOT%backend"
docker compose --profile rooms stop

echo.
echo RelaeWerks is off.
timeout /t 5 >nul
