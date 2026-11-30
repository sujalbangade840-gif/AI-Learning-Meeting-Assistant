# Technology Stack & Architectural Rationale

The architecture of the **AI Learning & Meeting Assistant** is engineered for high-throughput local inference, security, responsiveness, and minimal latency.

---

## 1. System Architecture Map

```
┌────────────────────────────────────────────────────────┐
│                   FRONTEND CLIENT                      │
│    React 18  •  TypeScript  •  Tailwind CSS  •  Vite   │
└───────────────────────────┬────────────────────────────┘
                            │ REST / WebSocket
┌───────────────────────────▼────────────────────────────┐
│                   BACKEND SERVICE                      │
│                 FastAPI (Python 3.10+)                 │
├───────────────────────────┬────────────────────────────┤
│     SECURITY MESH         │     AI INFERENCE MESH      │
│  • Magic-Byte Checker     │  • Faster-Whisper (CUDA)   │
│  • Sliding-Window Limiter │  • Ollama (qwen2.5:1.5b)   │
│  • BOLA User Isolation    │  • OpenCV & Tesseract OCR  │
│  • SSRF Shield            │  • ReportLab PDF Engine    │
├───────────────────────────┴────────────────────────────┤
│                   PERSISTENCE LAYER                    │
│      SQLite 3 (WAL Mode)  •  Local Encrypted Storage   │
└────────────────────────────────────────────────────────┘
```

---

## 2. Component Justification

### Frontend: React + TypeScript + Vite + Tailwind CSS
- **React 18 & TypeScript**: Ensures strict compile-time type safety across complex multimodal payloads (e.g., transcripts, bounding boxes, frame metadata).
- **Vite**: Provides instant hot-module replacement and ultra-fast production bundle compilation (43s complete build).
- **Tailwind CSS**: Delivers responsive UI styling that adapts effortlessly from 4K desktop workstations to mobile viewports.

### Backend: FastAPI & Uvicorn
- **Asynchronous Execution**: Native `asyncio` support allows handling long-running audio transcribing jobs without blocking lightweight metadata APIs.
- **Strict Pydantic Validation**: Automatically validates incoming JSON parameters and rejects malformed payloads.

### Speech-to-Text: Faster-Whisper (CTranslate2)
- Up to **4x faster** than OpenAI's standard Whisper implementation with significantly reduced VRAM footprint.
- Runs with full FP16 CUDA acceleration on local NVIDIA RTX hardware (or INT8 quantization on CPUs).

### Local Intelligence: Ollama (`qwen2.5:1.5b`)
- State-of-the-art multilingual reasoning model capable of generating structured JSON responses.
- Flawless comprehension of Indic languages (Hindi, Marathi, Hinglish) and rapid token generation speeds on consumer laptops.

### Computer Vision: OpenCV & FFmpeg
- Efficient keyframe extraction based on structural similarity (SSIM) and frame difference metrics.
- High-performance audio extraction and format demuxing from arbitrary video containers.

### Database: SQLite with WAL Mode
- Zero-configuration, zero-network-latency embedded persistence.
- Write-Ahead Logging (WAL) enables concurrent readers without database locking.
