@echo off
rem Put this file in the RelaeWerks folder (the one that contains "backend" and "frontend").
set ROOT=%~dp0

if not exist "%ROOT%backend" (
  echo Could not find the backend folder next to this file.
  echo Move start-relaewerks.cmd into the RelaeWerks folder and try again.
  pause
  exit /b 1
)

echo Waiting for Docker to be ready... (start Docker Desktop if it is not running)
:waitdocker
docker info >nul 2>&1
if errorlevel 1 (
  timeout /t 5 >nul
  goto waitdocker
)

echo Starting backend...
cd /d "%ROOT%backend"
docker compose --profile rooms up -d

echo Starting frontend and tunnel...
start "RelaeWerks frontend" cmd /k "cd /d %ROOT%frontend && npm install && npm run build && npm run dev"
start "RelaeWerks tunnel" cmd /k "devtunnel host relaewerks"

echo.
echo Done. Share: https://h2q4vjw0-3000.inc1.devtunnels.ms
timeout /t 10 >nul
