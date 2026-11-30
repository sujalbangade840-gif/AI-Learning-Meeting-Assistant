# Development Workflow & Contributing Guide

This guide establishes engineering conventions, development practices, branch management, and quality standards for the **AI Learning & Meeting Assistant** project.

---

## 1. Development Principles

1. **Local-First Reliability**: Features must operate cleanly without depending on external cloud APIs unless explicitly configuring remote model providers.
2. **Unified Analysis Engine**: All media inputs (microphones, screen streams, local uploads, YouTube URLs) must pass through `unified_engine.py` for structured intelligence synthesis.
3. **Zero-Trust Security**: No endpoint may access data without validating caller identity (`user_id`), checking file magic bytes, and preventing SSRF/traversal.
4. **Colloquial Localization**: Language translation must respect natural vernacular conventions (especially Indian English / Hinglish and Marathi) rather than robotic literal translations.

---

## 2. Project Layout

```
AI-Learning-Meeting-Assistant/
├── backend/
│   ├── main.py                  # FastAPI server and route endpoints
│   ├── database.py              # SQLite connection, queries, and user isolation
│   ├── security_guard.py        # Magic-byte validation, rate limiters, SSRF filter
│   ├── unified_engine.py        # Core LLM prompt synthesis & fallback pipeline
│   ├── video_analyzer.py        # Frame sampling, OCR, visual grounding, yt-dlp
│   ├── tests/                   # Complete pytest suite (54+ automated tests)
│   └── requirements.txt         # Pinned Python dependencies
├── frontend/
│   ├── src/                     # React + TypeScript + Tailwind source code
│   │   ├── components/          # Reusable UI widgets, search bars, player
│   │   ├── services/            # API client bindings
│   │   └── App.tsx              # Application layout and tabs
│   ├── package.json             # Frontend dependencies
│   └── vite.config.ts           # Vite build configuration
├── docs/                        # Technical documentation suite
└── competition/                 # Embarko 2026 Challenge submission package
```

---

## 3. Git Branching Strategy

- `main`: Production-ready, verified codebase. Every commit must pass all automated tests (`pytest`) and frontend production builds (`npm run build`).
- `feature/<feature-name>`: Scoped branch for developing new capabilities.
- `fix/<bug-name>`: Targeted branch for bug fixes.

### Commit Conventions
Follow Conventional Commits:
- `feat: implement visual grounding correlation in unified engine`
- `fix: resolve mobile search bar icon overlap in transcript view`
- `security: add magic byte check for media uploads`
- `docs: update API documentation with rate limit specifications`
- `test: add end-to-end BOLA isolation tests`

---

## 4. Code Quality & Pre-Commit Checklist

Before submitting changes or committing:
1. Run backend security and functionality tests:
   ```bash
   cd backend
   python -m pytest tests/ -v
   ```
   **Acceptance Criteria**: 100% pass rate.
2. Verify frontend compilation:
   ```bash
   cd frontend
   npm run build
   ```
   **Acceptance Criteria**: Zero TypeScript compiler errors or bundle failures.
