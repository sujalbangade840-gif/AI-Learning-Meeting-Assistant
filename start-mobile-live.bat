@echo off
title AI Learning & Meeting Assistant - Mobile Live Mode
echo ======================================================================
echo       AI LEARNING & MEETING ASSISTANT - MOBILE LIVE LAUNCHER
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/3] Starting FastAPI Backend on port 8000...
start "Assistant-Backend" cmd /k "cd backend && python main.py"

timeout /t 2 >nul

echo [2/3] Starting Frontend Server on port 5173...
start "Assistant-Frontend" cmd /k "cd frontend && npm run preview"

timeout /t 3 >nul

echo [3/3] Starting Cloudflare HTTPS Secure Tunnel for Mobile...
echo.
echo ======================================================================
echo   CONNECT FROM YOUR MOBILE PHONE:
echo   Look for the 'https://...trycloudflare.com' link in the Tunnel window!
echo   Open that link on your smartphone to record sessions on the go.
echo ======================================================================
echo.

cloudflared.exe tunnel --url http://localhost:5173

pause
