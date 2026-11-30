# Known Limitations & Future Roadmap

In the spirit of rigorous engineering transparency and open-source integrity, this document outlines current technical trade-offs and future development milestones for the **AI Learning & Meeting Assistant**.

---

## 1. Current Technical Limitations

### Local Hardware Requirements
- **Constraint**: Running local Faster-Whisper and local Ollama simultaneously requires an NVIDIA GPU with at least 4 GB VRAM for real-time inference speeds.
- **CPU Fallback Behavior**: On standard quad-core CPU hardware without a dedicated GPU, transcription runs using INT8 quantization, which increases processing latency for long lectures (typically ~0.5x to 1.0x real-time duration).

### Screen Capture Platform Support
- **Constraint**: In-browser screen recording via `navigator.mediaDevices.getDisplayMedia` requires modern desktop browsers (Chrome, Edge, Firefox, Safari) and is not natively supported on iOS or Android mobile browsers due to mobile operating system privacy constraints. Mobile users can record audio or upload files.

### YouTube Live Streams
- **Constraint**: The video link analyzer processes completed YouTube video URLs through `yt-dlp`. Ongoing live streams that have not finalized their archive manifest cannot be transcribed until the stream completes.

---

## 2. Future Engineering Roadmap

- **Milestone 1 (v2.2)**: Integration of lightweight WebAssembly (Wasm) Whisper for in-browser client-side edge transcription without backend processing.
- **Milestone 2 (v2.3)**: Real-time speaker diarization using local PyAnnote neural audio models to identify individual voices in multi-person conference rooms.
- **Milestone 3 (v2.4)**: Interactive semantic vector search across personal session libraries using local ChromaDB or FAISS embeddings.
- **Milestone 4 (v2.5)**: Automated calendar integration (Google Calendar, Outlook) with background bot invocation for scheduled virtual lectures and meetings.
