@echo off
title Archives AI Secretary - Setup and Run

echo.
echo ======================================================
echo   Archives AI Secretary v14.0 TRANSCENDENCE
echo ======================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 goto NO_NODE
for /f "tokens=*" %%i in ('node --version') do echo [OK] Node.js %%i

if exist .env goto HAS_ENV
echo [WARN] .env not found. Creating...
if exist .env.example copy .env.example .env >nul
if not exist .env echo ANTHROPIC_API_KEY=your-key-here> .env
echo [INFO] Edit .env to set your API keys.
notepad .env
pause
:HAS_ENV

if exist "node_modules" goto HAS_MODULES
echo.
echo [STEP 1/3] Installing dependencies...
call npm install
if %ERRORLEVEL% neq 0 goto FAIL
echo [OK] Done.
goto BUILD
:HAS_MODULES
echo [OK] Dependencies found.

:BUILD
echo.
echo [STEP 2/3] Building TypeScript...
call npm run build
if %ERRORLEVEL% neq 0 goto FAIL
echo [OK] Build complete.

echo.
echo [STEP 3/3] Starting server... (Ctrl+C to stop)
echo.
node dist/index.js
goto END

:NO_NODE
echo [ERROR] Node.js not found. Install from https://nodejs.org
goto END

:FAIL
echo [ERROR] Failed. Check messages above.

:END
echo.
pause
