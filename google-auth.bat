@echo off
title Google OAuth Setup

echo.
echo ======================================================
echo   Google Drive / Gmail / Calendar OAuth Setup
echo ======================================================
echo.
echo  Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env
echo  A browser will open for Google sign-in.
echo.
pause

npx tsx scripts/google-auth.ts

pause
