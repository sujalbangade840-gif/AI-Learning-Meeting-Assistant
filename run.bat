@echo off
title AI Learning & Meeting Assistant
echo ======================================================================
echo               AI LEARNING & MEETING ASSISTANT
echo        Offline-First AI - Multilingual Speech - Smart Notes - PDF
echo ======================================================================
echo.

cd /d "%~dp0"

echo [1/4] Checking Local Ollama AI Engine...
curl -s http://127.0.0.1:11434/api/tags >nul 2>&1
if %errorlevel% neq 0 (
    echo Starting Local Ollama Server...
    if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" (
        start "Ollama Engine" "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" serve
    ) else (
        start "Ollama Engine" ollama serve
    )
    timeout /t 3 >nul
) else (
    echo Local Ollama is active.
)

echo.
echo [2/4] Starting FastAPI Backend on http://localhost:8000 ...
start "Assistant Backend" cmd /k "cd backend && python main.py"

echo.
echo [3/4] Starting React Frontend on http://localhost:5173 ...
start "Assistant Frontend" cmd /k "cd frontend && npm run preview"

timeout /t 3 >nul

echo.
echo [4/4] Launching Cloudflare HTTPS Live Mobile Tunnel...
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
