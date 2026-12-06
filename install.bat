@echo off
title Archives AI Secretary - Install

echo.
echo ======================================================
echo   Archives AI Secretary v14.0 - Quick Install
echo ======================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 goto NO_NODE

for /f "tokens=*" %%i in ('node --version') do echo [OK] Node.js %%i

echo.
echo Installing npm packages...
call npm install
if %ERRORLEVEL% neq 0 goto FAIL

echo.
echo [OK] Installation complete! Run mcp.bat to start.
goto END

:NO_NODE
echo [ERROR] Node.js not found. Install from https://nodejs.org
goto END

:FAIL
echo [ERROR] npm install failed.

:END
echo.
pause
