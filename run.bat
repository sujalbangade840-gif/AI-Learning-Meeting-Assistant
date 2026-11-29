@echo off
title AI Learning & Meeting Assistant
echo ======================================================================
echo               AI LEARNING & MEETING ASSISTANT
echo        Multilingual Speech - Smart Notes - Diagrams - PDF
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/3] Starting FastAPI Backend on http://localhost:8000 ...
start "Assistant Backend" cmd /k "cd backend && python main.py"

echo [2/3] Starting React Frontend on http://localhost:5173 ...
start "Assistant Frontend" cmd /k "cd frontend && npm run preview"

timeout /t 3 >nul

echo [3/3] Launching Cloudflare HTTPS Live Mobile Tunnel...
if not exist "%TEMP%\cloudflared.exe" (
    copy "cloudflared.exe" "%TEMP%\cloudflared.exe" >nul 2>&1
)

if exist "%TEMP%\cloudflared.exe" (
    start "Cloudflare Mobile Tunnel" cmd /k ""%TEMP%\cloudflared.exe" tunnel --protocol http2 --url http://localhost:5173"
) else (
    start "Cloudflare Mobile Tunnel" cmd /k "cloudflared.exe tunnel --protocol http2 --url http://localhost:5173"
)

echo.
echo Opening Assistant in your browser...
start http://localhost:5173

echo.
echo ======================================================================
echo Application is running!
echo  - Laptop Access: http://localhost:5173
echo  - Mobile Live Access: See the HTTPS link in the Cloudflare window!
echo  - Backend API: http://localhost:8000/docs
echo ======================================================================
pause
