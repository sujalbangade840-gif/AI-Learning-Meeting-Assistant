@echo off
title AI Learning & Meeting Assistant - 100%% Offline Mode
echo ======================================================================
echo          AI LEARNING & MEETING ASSISTANT - 100%% OFFLINE MODE
echo          Local Speech Recognition + Local Ollama LLM + PDF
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
    echo Local Ollama is already active!
)

echo.
echo [2/4] Starting Offline FastAPI Backend on http://localhost:8000 ...
start "Assistant Backend (Offline)" cmd /k "cd backend && python main.py"

echo.
echo [3/4] Starting React Frontend on http://localhost:5173 ...
start "Assistant Frontend" cmd /k "cd frontend && npm run preview"

timeout /t 2 >nul

echo.
echo [4/4] Opening Assistant in Browser...
start http://localhost:5173

echo.
echo ======================================================================
echo 100%% OFFLINE APPLICATION ACTIVE!
echo  - No Internet Required (Works in Airplane Mode)
echo  - Speech Recognition: Faster-Whisper (Int8 CTranslate2)
echo  - Local Intelligence: Ollama (Qwen 2.5 / Gemma 2)
echo  - Multilingual Support: English, Hindi, Marathi, Hinglish
echo  - Notes & PDF: 100%% Local with Unicode Devanagari Font
echo  - URL: http://localhost:5173
echo ======================================================================
pause
