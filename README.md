# AI LEARNING & MEETING ASSISTANT (OmniScribe AI)

An autonomous, full-stack, AI-powered application designed for laptops, tablets, and mobile devices that listens to lectures, meetings, seminars, and workshops, generating structured notes, interactive flowcharts, and professional PDFs.

---

## 🌟 Key Features

1. **Ultra-Simple One-Tap Workflow**:
   - Open app $\rightarrow$ Click **START** $\rightarrow$ Assistant records continuously.
   - Click **STOP** $\rightarrow$ AI processes audio $\rightarrow$ Notes preview screen appears $\rightarrow$ Click **GENERATE PDF** to download.

2. **Multilingual Understanding**:
   - Seamlessly comprehends **English**, **Hindi**, **Marathi**, and **Hinglish** (code-switching mixed conversations).
   - Preserves all technical terminology, definitions, formulas, and critical details without mistranslation.
   - Filters out filler words and repetitive stuttering while retaining complete semantic meaning.

3. **Intelligent Session Categorization**:
   - **Lectures / Classes**: Overview, subject topics, detailed explanations, definitions, formulas, practical examples, Q&A, exam preparation questions (with difficulty tags), 5-minute revision notes, and key takeaways.
   - **Team Meetings**: Summary, topics discussed, key decisions made, action items table (with assignees, deadlines, priorities), and next steps.
   - **Seminars & Workshops**: Session overview, speaker contributions, practical lessons, and core takeaways.

4. **Visual Concept Diagrams & Flowcharts**:
   - Synthesizes technical diagrams and flowcharts in **Mermaid.js** (e.g. process flows, architectures, condition charts) and clean **SVG**.
   - Diagram copy option and instant interactive rendering.

5. **Notes Preview & Language Switcher**:
   - Review complete notes before PDF creation.
   - One-click instant translation/re-generation into **English**, **Hinglish**, **Hindi (हिंदी)**, or **Marathi (मराठी)**.

6. **Professional ReportLab PDF Generator**:
   - Multi-page PDF reports with document banners, session metadata, executive summary, tables for action items and definitions, callout boxes for exam prep, and page numbers ("Page X of Y").

7. **Session History & Self-Contained Storage**:
   - All recordings, notes, and generated PDFs remain securely saved on the USB drive.
   - Reopen, review, regenerate PDFs, or delete sessions anytime.

8. **Reliable Long-Session Audio Capture**:
   - HTML5 MediaRecorder with chunked streaming every 4 seconds.
   - IndexedDB client-side backup buffer guarantees zero data loss even if the browser tab reloads.
   - Live visual audio waveform display via Web Audio API.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.14, FastAPI, Uvicorn, Google GenAI SDK (Gemini 3.8 Flash), ReportLab, PyPDF, SQLite.
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, Mermaid.js.
- **Storage**: Portable SQLite database + local directory file storage on USB drive.

---

## 🚀 Quick Start Guide

### 1. Launch with One Click
Double-click `run.bat` inside this folder.
It automatically launches:
- Backend: `http://localhost:8000`
- Frontend: `http://localhost:5173`
- Opens your browser to `http://localhost:5173`.

### 2. Manual Startup

#### Backend
```powershell
cd backend
python main.py
```

#### Frontend
```powershell
cd frontend
npm run dev
```

---

## 🔒 Security & Privacy
- **Consent Gate**: Requires user confirmation before starting any recording.
- **Local Storage**: All recordings and notes remain locally on the USB drive.
- **API Key Masking**: Gemini API key is managed securely server-side and masked in the UI.
