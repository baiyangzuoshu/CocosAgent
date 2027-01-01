@echo off
setlocal
cd /d "%~dp0server"
if not exist data\staging.sqlite exit /b 1
set "LOOTERS_ADMIN_KEY="
for /f "delims=" %%i in ('python -c "import secrets; print(secrets.token_urlsafe(36))"') do set "LOOTERS_ADMIN_KEY=%%i"
if not defined LOOTERS_ADMIN_KEY exit /b 1
echo Temporary local admin password for this window only:
echo %LOOTERS_ADMIN_KEY%
python ops.py --db data\staging.sqlite --port 7590
endlocal
