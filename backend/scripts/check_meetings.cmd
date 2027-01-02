@echo off
rem Run from the backend folder. Tests use their own temporary database, never yours.
cd /d "%~dp0.."
docker compose -p relaecheck -f docker-compose.test.yml run --rm --build tests python -m pytest app/tests -v -rP
set RESULT=%ERRORLEVEL%
docker compose -p relaecheck -f docker-compose.test.yml down -v
echo.
echo --- Your running room services (read only) ---
docker compose --profile rooms ps
if %RESULT%==0 (echo ALL TESTS PASSED) else (echo SOME TESTS FAILED - see FAIL lines above)
exit /b %RESULT%
