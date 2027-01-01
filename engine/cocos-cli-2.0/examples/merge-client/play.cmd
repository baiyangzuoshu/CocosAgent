@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\web\manifest.json" (
    node ..\..\tools\cli.cjs build web --project .
    if errorlevel 1 goto failed
)
python -B server\run.py --open
if not errorlevel 1 exit /b 0
:failed
pause
exit /b 1
