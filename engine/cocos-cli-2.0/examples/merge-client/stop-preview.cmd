@echo off
setlocal
cd /d "%~dp0server"
if not exist ".build\preview.pid" exit /b 0
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $record=Get-Content -LiteralPath '.build\preview.pid'; if ($record.Count -ne 2) { exit 0 }; $process=Get-Process -Id ([int]$record[0]) -ErrorAction SilentlyContinue; if ($process -and $process.Path -eq (Resolve-Path -LiteralPath '.build\skynet.exe').Path -and $process.StartTime.ToUniversalTime().Ticks -eq [long]$record[1]) { Stop-Process -InputObject $process; $process.WaitForExit(5000) | Out-Null }"
if errorlevel 1 pause
