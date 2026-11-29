@echo off
title AI Learning & Meeting Assistant - Mobile Live Mode
echo ======================================================================
echo       AI LEARNING & MEETING ASSISTANT - MOBILE LIVE LAUNCHER
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/4] Starting FastAPI Backend on port 8000...
start "Assistant-Backend" cmd /k "cd backend && python main.py"

timeout /t 2 >nul

echo [2/4] Starting Frontend Server on port 5173...
start "Assistant-Frontend" cmd /k "cd frontend && npm run preview"

timeout /t 3 >nul

echo [3/4] Ensuring stable SSD runtime for Cloudflare Tunnel...
if not exist "%TEMP%\cloudflared.exe" (
    copy "cloudflared.exe" "%TEMP%\cloudflared.exe" >nul 2>&1
)

echo [4/4] Starting Cloudflare HTTPS Secure Tunnel (HTTP/2 Mode)...
echo.
echo ======================================================================
echo   CONNECT FROM YOUR MOBILE PHONE:
echo   Look for the 'https://...trycloudflare.com' link below!
echo   Open that link on your smartphone to record sessions on the go.
echo ======================================================================
echo.

if exist "%TEMP%\cloudflared.exe" (
    "%TEMP%\cloudflared.exe" tunnel --protocol http2 --url http://localhost:5173
) else (
    cloudflared.exe tunnel --protocol http2 --url http://localhost:5173
)

pause
