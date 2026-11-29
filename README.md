# AI LEARNING & MEETING ASSISTANT (OmniScribe AI)

An autonomous, full-stack, **100% Offline-First** AI application designed for laptops, tablets, and mobile devices that listens to lectures, meetings, seminars, and workshops—generating structured notes, interactive flowcharts, and professional multi-page PDFs locally without requiring cloud API keys, subscriptions, or continuous internet access.

---

## 🌟 Key Features

1. **100% Offline-First Architecture**:
   - Works in **airplane mode** without internet.
   - **Zero API keys** required: No OpenAI or Gemini accounts needed.
   - **Local Speech-to-Text**: Faster-Whisper (`CTranslate2` Int8 quantized) engine running on your CPU or GPU.
   - **Local Intelligence**: Ollama (`qwen2.5:1.5b` / `qwen2.5:3b` / `gemma2`) generating structured academic & executive notes.
   - **Local PDF Compiler**: ReportLab with native Devanagari Unicode support (`Nirmala.ttc`) rendering English, Hindi, and Marathi characters cleanly.

2. **Ultra-Simple One-Tap Workflow**:
   - Open app $\rightarrow$ Click **START** $\rightarrow$ Assistant records continuously.
   - Click **STOP** $\rightarrow$ Local AI processes audio $\rightarrow$ Notes preview screen appears $\rightarrow$ Click **GENERATE PDF** to download.

3. **Multilingual Understanding**:
   - Automatically detects and transcribes **English**, **Hindi**, **Marathi**, and **Hinglish** (code-switching mixed conversations).
   - Preserves all technical terminology, definitions, formulas, and critical details without mistranslation.
   - Removes fillers and stuttering while strictly grounding all notes in the actual speech transcript.

4. **Hardware-Aware Model Selection**:
   - Dynamic hardware inspection detects CPU cores, RAM, and GPU VRAM.
   - Automatically recommends optimal model pairings (e.g. `tiny`/`base`/`small` Whisper and `1.5B`/`3B` Qwen LLM).
   - Graceful fallback: If a heavy model is missing, the system gracefully downshifts to lightweight alternatives.

5. **Intelligent Session Categorization**:
   - **Lectures / Classes**: Overview, subject topics, detailed explanations, definitions, formulas, practical examples, Q&A, exam questions (with difficulty tags), quick revision notes, and key takeaways.
   - **Team Meetings**: Executive summary, topics discussed, key decisions made, action items table (with assignees, deadlines, priorities), and next steps.
   - **Seminars & Workshops**: Session overview, speaker contributions, practical lessons, and core takeaways.

6. **Professional ReportLab PDF Generator**:
   - Multi-page PDF reports with document banners, session metadata, executive summary, tables for action items and definitions, callout boxes for exam prep, page numbers ("Page X of Y"), and full verbatim timestamped transcripts.

7. **Session History & Self-Contained Storage**:
   - All recordings, notes, transcripts, and generated PDFs remain securely saved on the local drive in `backend/storage/`.
   - Reopen, review, regenerate PDFs, or delete sessions anytime.

8. **Reliable Long-Session Audio Capture**:
   - HTML5 MediaRecorder with chunked streaming every 4 seconds.
   - IndexedDB client-side backup buffer guarantees zero data loss even if the browser tab reloads.
   - Live visual audio waveform display via Web Audio API.

---

## 🛠️ Tech Stack

- **Speech Recognition**: Faster-Whisper 1.2.1 (CTranslate2 Int8, Silero VAD, imageio-ffmpeg PCM streaming).
- **Local Inference Engine**: Ollama v0.40+ (Qwen 2.5 1.5B / 3B, Gemma 2).
- **Backend API**: Python 3.14, FastAPI, Uvicorn, SQLite, ReportLab 4.4, Pytest.
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, Mermaid.js.
- **Storage**: Portable SQLite database (`assistant.db`) + local file storage on drive.

---

## 🚀 Quick Start Guide

### Option A: Run 100% Offline (Local Machine / Airplane Mode)
Double-click `run-offline.bat` inside this folder.
It automatically:
1. Verifies/starts the local Ollama AI engine (`localhost:11434`).
2. Starts the FastAPI backend (`http://localhost:8000`).
3. Starts the React application (`http://localhost:5173`).
4. Opens your browser directly to `http://localhost:5173`.

### Option B: Run with Mobile Live Access (Over Wi-Fi / Tunnel)
Double-click `start-mobile-live.bat` or `run.bat`.
It starts the backend, frontend, and a secure HTTPS tunnel so you can record lectures directly from your mobile smartphone browser while processing everything on your computer.

---

## 🧪 Automated Testing

To run the complete automated test suite (Hardware probe, PCM decoding, Faster-Whisper ASR, Ollama LLM, PDF compilation, Security sanitization, and End-to-End Pipeline):

```bash
cd backend
pytest -v tests/test_offline_suite.py -s
```

All 7 test suites pass completely without internet or external API calls.

---

## 📁 Directory Structure

```
AI-Learning-Meeting-Assistant/
├── run-offline.bat             # 1-click 100% offline launcher
├── run.bat                     # Full launcher with mobile live tunnel
├── start-mobile-live.bat       # Dedicated mobile tunnel launcher
├── docs/                       # Architecture, audit & benchmark reports
│   ├── OFFLINE_CONVERSION_REPORT.md
│   ├── APPLICATION_AUDIT_REPORT.md
│   └── OFFLINE_MIGRATION_PLAN.md
├── backend/
│   ├── main.py                 # FastAPI application & REST endpoints
│   ├── database.py             # SQLite database management
│   ├── hardware_probe.py       # Hardware inspection & model recommendations
│   ├── local_asr.py            # Faster-Whisper offline speech recognition
│   ├── local_llm.py            # Ollama local inference client & prompt templates
│   ├── offline_pipeline.py     # End-to-end ASR -> LLM -> PDF orchestrator
│   ├── pdf_service.py          # ReportLab PDF compiler with Nirmala Unicode font
│   ├── storage/
│   │   ├── assistant.db        # SQLite database
│   │   ├── models/             # Faster-Whisper downloaded weights (base, small, tiny)
│   │   ├── pdfs/               # Generated PDF documents
│   │   └── recordings/         # WebM audio recordings
│   └── tests/
│       └── test_offline_suite.py # Automated test suite (pytest)
└── frontend/
    ├── src/                    # React 18 UI components
    └── dist/                   # Production build
```
