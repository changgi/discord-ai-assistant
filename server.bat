@echo off
title Archives AI Secretary - PM2 Manager

echo.
echo ======================================================
echo   Archives AI Secretary - PM2 Server Manager
echo ======================================================
echo.
echo  [1] Start server      [6] Install PM2
echo  [2] Stop server       [7] Morning briefing
echo  [3] Restart server    [8] Weekly report
echo  [4] Check status      [9] MCP server
echo  [5] View logs         [0] Exit
echo.

set /p choice=Select: 

if "%choice%"=="1" goto S1
if "%choice%"=="2" goto S2
if "%choice%"=="3" goto S3
if "%choice%"=="4" goto S4
if "%choice%"=="5" goto S5
if "%choice%"=="6" goto S6
if "%choice%"=="7" goto S7
if "%choice%"=="8" goto S8
if "%choice%"=="9" goto S9
if "%choice%"=="0" goto END
goto END

:S1
call npm run build
pm2 start ecosystem.config.js
pm2 save
echo [OK] Server started.
goto END

:S2
pm2 stop all
echo [OK] Server stopped.
goto END

:S3
call npm run build
pm2 restart all
echo [OK] Server restarted.
goto END

:S4
pm2 status
goto END

:S5
pm2 logs --lines 50
goto END

:S6
call npm install -g pm2
call npm install -g pm2-windows-startup
call pm2-startup install
echo [OK] PM2 configured.
goto END

:S7
call npx tsx src/cron/morning-briefing.ts
goto END

:S8
call npx tsx src/cron/weekly-report.ts
goto END

:S9
call npx tsx mcp-server/index.ts
goto END

:END
echo.
pause
