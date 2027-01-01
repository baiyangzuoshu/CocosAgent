@echo off
setlocal
cd /d "%~dp0"
set "LOOTERS_PORT=7589"
set "LOOTERS_DB=./data/staging.sqlite"
set "LOOTERS_ORIGIN="
set "LOOTERS_WEB="
for /f "delims=" %%i in ('python server\deploy\freeze.py') do set "LOOTERS_WEB=%%i"
if not defined LOOTERS_WEB exit /b 1
echo http://127.0.0.1:7589/
call start.cmd
