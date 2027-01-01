@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\web\index.html" (
  pushd "..\engine\cocos-cli-2.0"
  node tools/cli.cjs build web --project ../../Looters
  if errorlevel 1 goto failed
  popd
)
cd server
if not exist data mkdir data
if not exist ".build\storage.dll" (
  python windows\build.py
  if errorlevel 1 goto failed
)
if not defined LOOTERS_PORT set LOOTERS_PORT=7588
echo Keep this window open while playing. Press Ctrl+C to stop.
".build\skynet.exe" config
if errorlevel 1 goto failed
exit /b 0
:failed
echo Failed to start. See server\README.md
pause
exit /b 1
