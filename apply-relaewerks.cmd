@echo off
rem Run once from the Homingo folder, after unzipping the rename.
cd /d "%~dp0"
if not exist "backend\.env" (echo backend\.env not found. Put this file in the Homingo folder. & pause & exit /b 1)

echo This permanently deletes the local database, queue, audio and recordings.
set /p OK=Type WIPE to continue: 
if not "%OK%"=="WIPE" (echo Nothing changed. & pause & exit /b 0)

pushd backend
docker compose --profile rooms down -v
if errorlevel 1 (echo Docker failed. Start Docker Desktop and run this again. & popd & pause & exit /b 1)
popd

powershell -NoProfile -Command "$p=(Resolve-Path 'backend\.env').Path; $t=[IO.File]::ReadAllText($p); $t=$t -replace '(?m)^APP_NAME=[^\r\n]*','APP_NAME=RelaeWerks' -replace ',[ \t]*meetflow\.co\.in','' -replace 'meetflow\.co\.in[ \t]*,?',''; [IO.File]::WriteAllText($p,$t)"
if errorlevel 1 (echo Could not update backend\.env. & pause & exit /b 1)

if exist start-meetflow.cmd del start-meetflow.cmd
if exist stop-meetflow.cmd del stop-meetflow.cmd

echo.
echo Done. Start the app with start-relaewerks.cmd and register a new account.
pause
