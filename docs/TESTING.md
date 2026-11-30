# Testing Suite & Verification Matrix

The **AI Learning & Meeting Assistant** maintains a comprehensive automated testing suite encompassing end-to-end user journeys, media pipelines, offline fallbacks, and zero-trust security controls.

---

## 1. Test Suite Architecture

```
backend/tests/
├── test_zero_trust_security.py      # 11 tests: BOLA, rate-limits, magic bytes, SSRF, traversal
├── test_competition_e2e_suite.py    # 13 tests: End-to-end workflows across all 6 modalities
├── test_offline_suite.py            # 10 tests: Offline whisper, ollama fallbacks, PDF generation
├── test_screen_and_meeting.py       # 10 tests: Screen recording, chunk ingestion, speaker labels
└── test_video_analyzer.py          # 10 tests: Frame extraction, visual grounding, YouTube sanitization
```

**Total Automated Tests**: 54 Tests  
**Status**: 100% Passing (54 passed in 174.62s)

---

## 2. Test Suites Overview

### 2.1 Zero-Trust Security Suite (`test_zero_trust_security.py`)
- `test_unauthenticated_session_access_rejection`: Rejects session requests lacking user identity.
- `test_bola_cross_user_isolation`: Verifies User A cannot read, modify, or delete User B's sessions.
- `test_magic_byte_audio_validation`: Blocks renamed executables/scripts pretending to be audio.
- `test_magic_byte_video_validation`: Blocks non-video payloads sent to video endpoints.
- `test_path_traversal_rejection`: Prevents `../` directory escapes on frame and file endpoints.
- `test_ssrf_protection`: Blocks private IP blocks, localhost, and AWS metadata URLs in link analyzer.
- `test_rate_limiting_enforcement`: Asserts `429 Too Many Requests` when flooding endpoints.
- `test_prompt_injection_speech_isolation`: Asserts adversarial prompt injection in audio cannot compromise LLM system prompt.
- `test_settings_authorization_and_validation`: Confirms admin endpoints reject unauthorized callers with `403 Forbidden`.
- `test_database_sql_injection_defense`: Verifies SQL injection attempts in search strings are safely parameterized.
- `test_security_headers_present`: Confirms CSP, HSTS, X-Frame-Options, and X-Content-Type-Options on all responses.

### 2.2 Competition End-to-End Suite (`test_competition_e2e_suite.py`)
- Full simulation of complete user lifecycle: recording audio → real-time streaming chunks → visual keyframe extraction → unified AI synthesis → translation to Hindi/Marathi/Hinglish → PDF report generation.

### 2.3 Offline Fallback Suite (`test_offline_suite.py`)
- Validates graceful degradation when Ollama or GPU models are momentarily unreachable.
- Asserts that structured rule-based extractive summaries generate valid, actionable notes and key takeaways.

---

## 3. Running the Tests

### Execute Entire Suite
```bash
cd backend
python -m pytest tests/ -v
```

### Run Only Security Suite
```bash
python -m pytest tests/test_zero_trust_security.py -v
```

### Run with Coverage Report
```bash
python -m pytest --cov=. --cov-report=term-missing tests/
```

---

## 4. Frontend Build Verification

To guarantee frontend client stability and type correctness:
```bash
cd frontend
npm run build
```
Build verification confirms zero TypeScript errors, clean bundle compilation, and minified production artifacts under `frontend/dist`.
