# System Architecture & Technical Specifications
## AI Learning & Meeting Assistant (Embarko 2026 Edition)

---

## 1. High-Level System Architecture

The **AI Learning & Meeting Assistant** is architected around an offline-first, client-server design where heavy multimodal intelligence tasks are offloaded to local hardware accelerators (Faster-Whisper on CUDA and Ollama LLMs).

```mermaid
flowchart TD
    subgraph Client_Layer ["Client Layer (React 18 + Vite)"]
        UI_DASH["Dashboard & Session History"]
        UI_REC["Live Audio & Screen Recorder"]
        UI_UPL["Media Uploader & URL Analyzer"]
        UI_VIEW["Interactive Video & Notes Viewer"]
    end

    subgraph API_Gateway ["FastAPI Gateway & Security Layer"]
        MW_CORS["CORS & Origin Filtering"]
        MW_SEC["Security Headers (CSP, HSTS, X-Frame)"]
        MW_RL["Sliding-Window Rate Limiter"]
        MW_AUTH["BOLA/IDOR User-Id Scoping Gate"]
    end

    subgraph Core_Services ["Backend Application Services"]
        SRV_UNIFIED["Unified Content Understanding Engine"]
        SRV_ASR["Faster-Whisper CUDA Speech Recognizer"]
        SRV_VISION["Keyframe & Scene Transition Service"]
        SRV_OCR["Thread-Safe Local Windows Media OCR"]
        SRV_LLM["Ollama Qwen 2.5 Structured Synthesizer"]
        SRV_PDF["ReportLab Devanagari Unicode Compiler"]
    end

    subgraph Storage_Layer ["Persistent Local Storage Layer"]
        DB_SQLITE["SQLite Database (assistant.db)"]
        FS_REC["Storage: /recordings (WebM/MP4)"]
        FS_FRAMES["Storage: /frames (JPEG Thumbnails)"]
        FS_PDFS["Storage: /pdfs (Compiled Documents)"]
    end

    Client_Layer --> API_Gateway
    API_Gateway --> Core_Services
    Core_Services --> Storage_Layer
```

---

## 2. User Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser
    participant API as FastAPI Gateway
    participant Guard as Security Guard
    participant DB as SQLite Database
    participant Worker as Background Task Worker
    participant Engine as Unified AI Engine

    User->>API: POST /api/sessions (Create Session)
    API->>Guard: Verify Rate Limit & Sanitize X-User-Id
    Guard-->>API: Authorized
    API->>DB: INSERT session record (status: 'recording')
    DB-->>API: Session ID generated
    API-->>User: Return {id: session_id, status: 'recording'}

    User->>API: POST /api/sessions/{id}/upload (Media Upload)
    API->>Guard: Validate Magic Bytes & Check Ownership
    Guard-->>API: Verified (Authentic Container)
    API->>Worker: Dispatch run_unified_background_task
    API-->>User: Return HTTP 200 {status: 'processing'}

    Worker->>Engine: Run Unified Multimodal Pipeline
    Engine->>DB: Progressive Checkpoints (25%, 50%, 85%)
    User->>API: Poll GET /api/sessions/{id}
    API-->>User: Return progress & current status

    Engine->>DB: Finalize Notes, Diagrams & Set status: 'completed'
    User->>API: GET /api/sessions/{id}/pdf
    API-->>User: Stream Devanagari Master PDF
```

---

## 3. Audio & Video Processing Lifecycle

```mermaid
flowchart LR
    A["Raw Media Input\n(WebM, MP4, WAV, Link)"] --> B{"Has Video Track?"}
    
    B -- "Yes" --> C["FFmpeg Demuxer\n(Audio Stream Extraction)"]
    B -- "Yes" --> D["OpenCV Scene Sampler\n(Laplacian & Edge Density)"]
    B -- "No" --> C
    
    C --> E["16 kHz 16-bit Mono PCM\n(Memory Buffer)"]
    E --> F["Faster-Whisper CUDA\n(CTranslate2 + Silero VAD)"]
    
    D --> G["Representative Keyframes\n(Saved to /storage/frames)"]
    G --> H["Local Windows OCR\n(Slide & Code Text Extraction)"]
    
    F --> I["Timestamped Speech Segments"]
    H --> J["Extracted On-Screen Text"]
    
    I & J --> K["Temporal Alignment Module\n(Speech & Visual Cross-Correlation)"]
```

---

## 4. Unified AI Analysis Workflow

```mermaid
flowchart TD
    subgraph Ingestion ["Ingestion & Synthesis Context"]
        IN_TXT["Speech Transcript Segments"]
        IN_OCR["On-Screen OCR & Keyframe Observations"]
        IN_CAT["Heuristic Content Classifier\n(Lecture, Meeting, Tutorial, Seminar)"]
    end

    subgraph Guardrails ["Defensive Intelligence Architecture"]
        G_PROMPT["Universal Passive Instruction Gate\n(Zero Prompt Execution from Transcripts)"]
        G_LANG["Cultural Tone & Grammar Directives\n(Hindi, Marathi, Hinglish, English)"]
        G_GROUND["Strict Source Grounding Requirement\n(Separate Observed Facts from Inferences)"]
    end

    subgraph LLM_Inference ["Local Quantized Inference (Ollama)"]
        OLLAMA["Qwen 2.5 1.5B (4096 Context, temp=0.2)"]
        FALLBACK["Structural Synthesis Recovery Engine"]
    end

    subgraph Output_Formatting ["Structured Intelligence Products"]
        OUT_SUMMARY["Executive Summary & Overview"]
        OUT_TOPICS["In-Depth Concepts & Explanations"]
        OUT_ACTIONS["Action Items, Assignees & Deadlines"]
        OUT_MERMAID["Compile-Ready Mermaid.js Flowchart"]
        OUT_EXAM["University 6-7 Mark Model Answers"]
    end

    Ingestion --> Guardrails
    Guardrails --> OLLAMA
    OLLAMA -- "On Parse Error" --> FALLBACK
    OLLAMA --> Output_Formatting
    FALLBACK --> Output_Formatting
```

---

## 5. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend Client
    participant Router as API Endpoint
    participant Guard as Security Guard
    participant DB as SQLite DB

    Client->>Router: Request with X-User-Id header
    Router->>Guard: resolve_effective_user(x_user_id)
    Guard-->>Router: Clean user ID string

    Router->>DB: get_session(session_id, user_id=clean_user)
    alt Session belongs to user
        DB-->>Router: Session record returned
        Router-->>Client: HTTP 200 (Authorized Operation)
    else Session belongs to different user or missing
        DB-->>Router: None returned
        Router-->>Client: HTTP 404 (Not Found / IDOR Blocked)
    end
```

---

## 6. PDF Generation Workflow

```mermaid
flowchart TD
    A["Trigger: POST /api/sessions/{id}/pdf"] --> B["Fetch Session Data & JSON Notes"]
    B --> C["Font Setup: Register Nirmala UI TrueType Font"]
    C --> D["ReportLab Document Canvas Setup\n(NumberedCanvas with Header/Footer)"]
    D --> E["Flowable Compilation"]
    
    subgraph Flowables ["ReportLab Flowable Elements"]
        E1["Branded Title & Metadata Banner"]
        E2["Executive Summary Block"]
        E3["Concept & Explanation Paragraphs"]
        E4["Action Items Table (ColWidths, Box Styling)"]
        E5["Exam Prep & 6-7 Mark Model Answers"]
        E6["Mermaid Source Representation"]
        E7["Timestamped Verbatim Transcript"]
    end

    E --> E1 & E2 & E3 & E4 & E5 & E6 & E7
    E1 & E2 & E3 & E4 & E5 & E6 & E7 --> F["Two-Pass Page Numbering Build"]
    F --> G["Write File to /storage/pdfs/{id}.pdf"]
    G --> H["Stream Binary PDF to User\n(Content-Type: application/pdf)"]
```

---

## 7. Storage Architecture & Deletion Lifecycle

All user session data is contained locally within the project folder under `backend/storage/`:
- `assistant.db`: Portable SQLite database tracking session status, notes JSON, and metadata.
- `recordings/`: Original media files (`{id}.webm`, `{id}.mp4`, `{id}.wav`).
- `frames/{id}/`: Extracted thumbnail images from video/screen sessions.
- `pdfs/`: Compiled PDF reports (`{id}.pdf`).

### Atomic Deletion Process
When `DELETE /api/sessions/{id}` is executed:
1. Ownership is verified against `X-User-Id`.
2. Audio file is removed from disk.
3. Video file is removed from disk.
4. Generated PDF is removed from disk.
5. Extracted frames folder (`storage/frames/{id}`) is recursively purged.
6. SQLite database record is deleted.
This guarantees zero orphaned files or disk clutter.
