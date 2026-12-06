@echo off
title Archives AI Secretary - MCP Server

echo.
echo ======================================================
echo   Archives AI Secretary - MCP Server (stdio)
echo   103 tools available
echo ======================================================
echo.

if exist "node_modules" goto SKIP_INSTALL
echo [INFO] Installing dependencies (first run)...
call npm install
if %ERRORLEVEL% neq 0 goto INSTALL_FAIL
echo [OK] Dependencies installed.
echo.
:SKIP_INSTALL

echo [INFO] Starting MCP server...
echo        Press Ctrl+C to stop.
echo.
npx tsx mcp-server/index.ts
goto END

:INSTALL_FAIL
echo [ERROR] npm install failed.
:END
pause
