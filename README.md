# AI Learning & Meeting Assistant
> **Tagline**: *"Record Anything. Understand Everything."*

[![Embarko 2026 Ready](https://img.shields.io/badge/Embarko%20Student%20Challenge-2026%20Submission-blue.svg)](https://github.com/sujalbangade840-gif/AI-Learning-Meeting-Assistant)
[![Offline First](https://img.shields.io/badge/AI%20Inference-100%25%20Offline%20Local-green.svg)](#system-architecture)
[![Test Suite](https://img.shields.io/badge/Tests-54%2F54%20Passing-brightgreen.svg)](#testing-and-verification)
[![Security Hardened](https://img.shields.io/badge/Zero--Trust-Security%20Hardened-purple.svg)](docs/SECURITY.md)

---

## 1. Project Overview

The **AI Learning & Meeting Assistant** is a 100% offline-first, multimodal content-understanding application built for higher education, seminars, lectures, and corporate meetings. It eliminates fragmented productivity workflows by accepting **six distinct media modalities** and funneling them into **one unified content-understanding engine**.

### The Core Problem
Students and knowledge workers attend dozens of lectures and technical meetings weekly. Critical information is split between:
1. Spoken narrative (lectures, discussions, debates).
2. Visual demonstration (slides, live code, architecture diagrams, video tutorials).

Existing SaaS tools create isolated silos: separate transcription tools for voice, separate plugins for YouTube, and separate OCR tools for screens. Furthermore, cloud solutions compromise user privacy, leak proprietary meetings, and accumulate expensive per-minute API fees.

### The Solution: One Unified Engine
The AI Learning & Meeting Assistant processes speech, on-screen text (OCR), and visual scene transitions simultaneously using local hardware acceleration (Faster-Whisper on CUDA + local Ollama models). It extracts grounded structured notes, Mermaid flowcharts, action items, and Devanagari Unicode PDFs with zero cloud dependence.

---

## 2. Six Input Modalities → One Content Engine

The application unifies content ingestion across six real-world learning and meeting workflows:

| # | Input Modality | Ingestion Channel | Extracted Signals |
| :-: | :--- | :--- | :--- |
| **1** | **Live Audio Recording** | HTML5 MediaRecorder (chunked WebM stream) | 16 kHz Mono PCM dialogue transcript |
| **2** | **Screen Recording** | DisplayMedia API capture | Video frames + Windows Native OCR text |
| **3** | **Screen + Microphone** | Dual synchronized MediaStream | Spoken explanation aligned with visible slide text |
| **4** | **Audio File Upload** | Drag & drop (MP3, WAV, M4A, OGG, FLAC) | Deep speech recognition & speaker statements |
| **5** | **Video File Upload** | Direct upload (MP4, WebM, MOV, MKV) | Multimodal audio tracks + visual keyframes |
| **6** | **Public Video URLs** | Secure YouTube & web video stream fetcher | Stream demuxing + SSRF-defended metadata extraction |

---

## 3. Key Innovations & Differentiators

1. **Understands Both What People Say and Show**:
   Correlates spoken dialogue with on-screen slides, terminal commands, code snippets, and diagrams to eliminate hallucinated notes.
2. **True Air-Gapped Zero-Leak Privacy**:
   All speech recognition, visual OCR, and text synthesis run locally on consumer GPU hardware (NVIDIA RTX 3060 Laptop GPU tested). Recordings never leave the user's computer.
3. **Regionally Calibrated Multilingual Intelligence**:
   - **Hindi (हिंदी)**: Natural everyday conversational Hindi (*सरल बोलचाल की हिंदी*), avoiding archaic Sanskrit terms while keeping technical terms in English.
   - **Marathi (मराठी)**: Authentic Marathi grammar and vocabulary (*आहे, नाही, सांगितले, समजून घेऊया*), completely eliminating incorrect Hindi verb defaults.
   - **Hinglish**: Natural colloquial blend of Hindi grammatical structure with English technical vocabulary.
   - **English**: Concise, authoritative academic and executive documentation.
4. **Interactive Mermaid.js Architecture & Flowcharts**:
   Automatically synthesizes valid Mermaid diagram code representing processes, architectures, or concept hierarchies.
5. **Unicode Master PDF Export**:
   Compiles comprehensive multi-page PDF documents with native Devanagari font rendering (Nirmala UI) and structured revision tables.

---

## 4. System Architecture

```mermaid
flowchart TD
    subgraph Inputs ["6 Unified Input Modalities"]
        IN1["Live Mic Audio"]
        IN2["Screen Recording"]
        IN3["Screen + Mic"]
        IN4["Audio Upload"]
        IN5["Video Upload"]
        IN6["Public Video Link"]
    end

    subgraph Defense ["Defensive Inspection Gate"]
        SEC1["SSRF Defense & IP Validator"]
        SEC2["Magic-Byte Container Validator"]
        SEC3["Sliding-Window Rate Limiter"]
    end

    subgraph Core_Engine ["Unified AI Content Engine"]
        A1["FFmpeg Audio Extractor (16kHz Mono)"]
        A2["Faster-Whisper CUDA Speech Recognizer"]
        V1["Keyframe Sampling & Scene Change Detector"]
        V2["Local Media OCR Text Extractor"]
        ALIGN["Temporal Context Correlator"]
        LLM["Local Quantized LLM (Ollama Qwen 2.5)"]
    end

    subgraph Deliverables ["Structured Intelligence Artifacts"]
        OUT1["Interactive Dashboard & Video Analyzer"]
        OUT2["Mermaid.js System & Workflow Diagrams"]
        OUT3["Action Items & Ownership Matrix"]
        OUT4["Unicode Master PDF Document"]
    end

    IN1 & IN4 --> SEC2 --> A1
    IN2 & IN3 & IN5 --> SEC2 --> A1 & V1
    IN6 --> SEC1 --> SEC2 --> A1 & V1
    A1 --> A2 --> ALIGN
    V1 --> V2 --> ALIGN
    ALIGN --> LLM
    LLM --> OUT1 & OUT2 & OUT3 & OUT4
```

---

## 5. Technology Stack

### Backend & AI Pipelines
- **Framework**: FastAPI (Python 3.10+) with Uvicorn ASGI server
- **Speech-to-Text**: Faster-Whisper (CUDA-accelerated CTranslate2 runtime with Silero VAD)
- **Local Inference**: Ollama (`qwen2.5:1.5b` default, compatible with 3B/7B models)
- **Computer Vision**: OpenCV (scene transition detection, Laplacian edge density, thumbnail generation)
- **Media Decoding**: FFmpeg via `imageio-ffmpeg` & `yt-dlp`
- **PDF Generation**: ReportLab 4.x with Devanagari Unicode TrueType font registration
- **Database**: SQLite with parameterized queries and user session isolation

### Frontend & Client UI
- **Framework**: React 18 with Vite build toolchain
- **Styling**: Tailwind CSS with dark and light theme support
- **Icons & Components**: Lucide React
- **Diagrams**: Mermaid.js dynamic flowcharts
- **Audio Capture**: HTML5 MediaRecorder API with Web Audio API live waveform visualizer

---

## 6. Security & Privacy Hardening

The application conforms to a strict zero-trust defensive model:
- **BOLA / IDOR Defense**: All session resources, media files, frames, and PDFs are scoped to client session identifiers (`X-User-Id`). Unauthorized access attempts receive HTTP 404.
- **Magic-Byte Integrity Validation**: Real-time inspection of container headers (RIFF/WAVE, ID3, EBML, ISO ftyp) prevents extension-spoofing and malicious binary uploads.
- **SSRF Defense**: Socket-level DNS resolution checks reject requests to private IP ranges (RFC 1918, RFC 3927, loopback, and cloud metadata endpoints).
- **Anti-DoS Rate Limiting**: In-memory sliding-window limiter throttles heavy processing to 20 requests/minute and standard endpoints to 120 requests/minute (HTTP 429).
- **Production Headers**: Enforces Content-Security-Policy (CSP), Strict-Transport-Security (HSTS), X-Frame-Options (`DENY`), and X-Content-Type-Options (`nosniff`).
- **Prompt Injection Defense**: Guardrails treat all transcribed speech and OCR text strictly as passive content; commands embedded in speech are summarized rather than executed.

---

## 7. Quick Start Guide

### Prerequisites
1. **OS**: Windows 10/11 64-bit or Linux
2. **Python**: Python 3.10 or higher
3. **Node.js**: Node.js 18 or higher
4. **GPU (Recommended)**: NVIDIA GPU with CUDA support (CPU execution also supported)
5. **Ollama**: Installed from [ollama.com](https://ollama.com) with the model pulled:
   ```bash
   ollama pull qwen2.5:1.5b
   ```

### 1-Click Launchers (Windows)
- **100% Offline Mode**: Double-click `run-offline.bat`
- **Mobile Live Mode**: Double-click `run.bat` or `start-mobile-live.bat`

### Manual Setup

#### 1. Backend Setup
```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run build
npm run preview -- --port 5173 --host 0.0.0.0
```
Open `http://localhost:5173` in your browser.

---

## 8. Testing and Verification

Run the comprehensive 54-test automated verification suite:

```bash
cd backend
python -m pytest tests/ -v
```

### Test Suite Breakdown:
- `test_zero_trust_security.py` (11 tests): Magic bytes, BOLA/IDOR isolation, SSRF blocking, rate limiting, and prompt injection defense.
- `test_competition_e2e_suite.py` (20 tests): 20 competition scenarios covering all 6 modalities, 4 languages, diagrams, PDFs, and crash recovery.
- `test_offline_suite.py` (10 tests): Hardware inspection, audio PCM decoding, speech recognition, local LLM generation, and PDF output.
- `test_screen_and_meeting.py` (5 tests): Screen recording database schema, video-audio separation, and meeting minutes synthesis.
- `test_video_analyzer.py` (8 tests): Video URL SSRF validation, keyframe extraction, and frame serving security.

---

## 9. Documentation Directory

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): Deep-dive system architecture and Mermaid lifecycle diagrams.
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md): REST API endpoints, parameter schemas, and error codes.
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md): Database tables, relationships, and data lifecycle.
- [docs/SECURITY.md](docs/SECURITY.md): Threat modeling, defense architecture, and responsible disclosure policy.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Production deployment and Embarko challenge hosting guide.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): Local development workflow, coding standards, and branch strategy.
- [docs/TESTING.md](docs/TESTING.md): Testing guidelines, coverage matrices, and benchmark procedures.
- [competition/](competition/): Official Embarko Student Challenge 2026 submission package.

---

## 10. License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
