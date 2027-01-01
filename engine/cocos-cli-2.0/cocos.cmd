@echo off
node "%~dp0tools\cli.cjs" %*
exit /b %errorlevel%
