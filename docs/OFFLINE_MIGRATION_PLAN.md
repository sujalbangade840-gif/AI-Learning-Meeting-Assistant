# Architecture Assessment & Offline-First Migration Plan

## 1. Executive Summary & Hardware Context

The objective is to convert **AI Learning & Meeting Assistant (OmniScribe AI)** into a **100% offline-first application** that runs entirely locally without any external API keys (Gemini/OpenAI), subscriptions, cloud audio processing, or mandatory internet connectivity.

### Discovered Hardware Profile
- **CPU**: 12th Gen Intel Core i7-12700H (14 Cores, 20 Logical Processors)
- **RAM**: 16 GB DDR4/DDR5 (~15.7 GB visible)
- **GPU**: NVIDIA GeForce RTX 3060 Laptop GPU (6,144 MB VRAM, CUDA compute supported)
- **Primary Storage**: USB Drive (`F:`) with >100 GB remaining; Host SSD (`C:`) with ~13.9 GB remaining
- **OS**: Windows 11 64-bit

**Hardware Assessment**: This machine has excellent hardware capabilities. The 6GB VRAM RTX 3060 paired with a 14-core i7 enables running:
1. **Local Whisper Speech Recognition**: `faster-whisper` (`base` or `small` multilingual) with FP16/INT8 CUDA execution (or high-speed AVX2 on CPU).
2. **Local LLM Intelligence via Ollama**: `qwen2.5:3b` (~2.0 GB VRAM) running completely inside GPU memory at >60 tokens/second, with `qwen2.5:1.5b` (~1.0 GB) as a lightweight CPU fallback.

---

## 2. Component Reusability Matrix

| Component | Current Implementation | Reusability | Action Required |
| :--- | :--- | :--- | :--- |
| **Audio Capture** | MediaRecorder (4s chunks, Web Audio API, IndexedDB) | **100% Reusable** | Keep intact; already works completely offline in browser. |
| **UI Components** | React 18, Vite, Tailwind, Mermaid.js | **100% Reusable** | Keep intact; Mermaid renders diagrams client-side without cloud. |
| **Database** | SQLite (`storage/assistant.db`) on USB drive | **100% Reusable** | Keep intact; already offline and portable. |
| **PDF Engine** | ReportLab with `Nirmala` TrueType Devanagari Unicode font | **100% Reusable** | Keep intact; verified offline rendering of English, Hindi, and Marathi. |
| **Speech-to-Text** | Google GenAI cloud upload | **Replace** | Replace with local `faster-whisper` / `whisper.cpp` engine. |
| **Intelligence Engine**| Cloud Gemini API call | **Replace** | Replace with local `Ollama` REST API (`http://127.0.0.1:11434`). |
| **Hardware Probe** | None | **New Module** | Detect CPU/RAM/VRAM and automatically select model tier. |

---

## 3. Open-Source Reference Architecture Analysis

1. **`ompathakbaap/Smartnote_Offline_ASR-NLP`**:
   - Demonstrated local speech transcription with Whisper.cpp and rule-based + local NLP summarization.
   - *Key takeaway for our app*: Keep transcript timestamps alongside extracted notes and compute Real-Time Factor (RTF) metrics.
2. **`pretyflaco/millet`**:
   - Clean architecture for local meeting transcription using local LLMs (Ollama) to extract structured action items and decisions without internet.
   - *Key takeaway for our app*: Use structured JSON schema enforcement with Ollama to prevent model hallucination.
3. **`pooyahe/RECAP` & `metaxylen/lectern`**:
   - Hierarchical segmenting: Long recordings are split into timestamped segments (5–10 min blocks), summarized incrementally, then synthesized into master notes.
4. **`ggml-org/whisper.cpp` & `faster-whisper`**:
   - Whisper CTranslate2/GGML implementations provide 4x faster transcription than vanilla PyTorch and require no Python torch bloat.
5. **`ollama/ollama`**:
   - Standardized local HTTP inference daemon (`localhost:11434`), zero-configuration model swapping, native GPU acceleration on NVIDIA RTX GPUs.

---

## 4. Multi-Stage Migration Plan

```mermaid
flowchart TD
    A["Stage 1: Hardware Probe & Environment Setup"] --> B["Stage 2: Offline ASR Integration (faster-whisper)"]
    B --> C["Stage 3: Offline LLM Integration (Ollama + Qwen 2.5)"]
    C --> D["Stage 4: Intelligent Notes & Multi-Stage Pipeline"]
    D --> E["Stage 5: Offline PDF Generation & Font Hardening"]
    E --> F["Stage 6: End-to-End Testing (English, Hindi, Marathi, Hinglish)"]
    F --> G["Stage 7: Airplane-Mode Verification & Documentation"]
```

### Stage 1: Hardware Probe & Auto-Configuration
- Implement `backend/hardware_probe.py` to inspect available GPU/VRAM and RAM.
- Automatically select optimal model configuration:
  - **Tier 1 (GPU >= 4GB VRAM)**: `faster-whisper` (small multilingual) + `qwen2.5:3b` on GPU.
  - **Tier 2 (CPU / Low RAM)**: `faster-whisper` (base multilingual) + `qwen2.5:1.5b` on CPU.

### Stage 2: Offline Speech Recognition Integration
- Integrate local multilingual Whisper (`faster-whisper` using INT8/FP16 quantization).
- Models cached in `storage/models/` on the USB drive so they persist and operate offline.
- Automatic language detection (English, Hindi, Marathi, Hinglish code-switching).
- Timestamped segments generation (`[HH:MM:SS - HH:MM:SS] Text`).

### Stage 3: Local LLM Engine Integration (Ollama)
- Connect to local Ollama instance on `http://127.0.0.1:11434`.
- Pull recommended multilingual model (`qwen2.5:3b` or `qwen2.5:1.5b`), known for top-tier Hindi, Marathi, and Hinglish understanding.
- Fallback detection: If Ollama is not running, provide clear in-app guidance and allow one-click fallback.

### Stage 4: Intelligent Notes Synthesis Pipeline
- Ground note generation strictly in the transcript text (preventing hallucinations).
- Extract session-specific structures:
  - **Lecture**: Topic hierarchy, definitions, practical examples, Q&A, exam prep, 5-minute revision.
  - **Meeting**: Decisions, action items table (with assignee & deadline), unresolved questions.
  - **Seminar**: Key takeaways, speaker highlights.
- Generate valid Mermaid.js diagrams representing concepts from the transcript.

### Stage 5: Offline Multi-Language PDF Generation
- Ensure ReportLab utilizes Windows `Nirmala.ttc` for seamless English, Hindi, and Marathi text.
- Embed timestamped transcript as an optional appendix.

### Stage 6 & 7: Verification & Offline Validation
- Test offline recording, transcription, and note generation across English, Hindi, Marathi, and Hinglish.
- Test disconnected/airplane mode.
