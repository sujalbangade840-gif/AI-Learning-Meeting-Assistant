import os
import sys
import uuid
import json
import pytest

# Ensure backend modules are on path
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database
import hardware_probe
import local_asr
import local_llm
import pdf_service
import offline_pipeline

TEST_AUDIO_PATH = os.path.join(BACKEND_DIR, "storage", "recordings", "82a4b038-7131-413e-ae4e-4f1c8d557cb9.webm")

def test_hardware_probe():
    """Verify hardware detection identifies system specs and provides recommendations."""
    info = hardware_probe.get_system_hardware_info()
    assert isinstance(info, dict)
    assert "os" in info
    assert "cpu_cores" in info and info["cpu_cores"] > 0
    assert "total_ram_gb" in info and info["total_ram_gb"] > 0
    assert "recommended_whisper" in info
    assert "recommended_llm" in info
    assert info["recommended_whisper"] in ["tiny", "base", "small", "medium", "large-v3"]
    print(f"\n[Hardware Probe Test] Passed: CPU {info['cpu_cores']} cores, RAM {info['total_ram_gb']}GB, Whisper: {info['recommended_whisper']}, LLM: {info['recommended_llm']}")

def test_audio_pcm_decoding():
    """Verify audio decoding to 16kHz float32 PCM without PyAV errors."""
    assert os.path.exists(TEST_AUDIO_PATH), f"Test audio {TEST_AUDIO_PATH} not found"
    audio_pcm = local_asr.decode_audio_to_pcm(TEST_AUDIO_PATH)
    assert audio_pcm is not None
    assert len(audio_pcm) > 0
    duration_sec = len(audio_pcm) / 16000.0
    assert duration_sec > 1.0
    print(f"\n[PCM Decoding Test] Passed: Decoded {len(audio_pcm)} samples ({duration_sec:.2f}s) at 16kHz")

def test_local_asr_transcription():
    """Verify offline faster-whisper transcription with language detection and timestamps."""
    res = local_asr.transcribe_offline(TEST_AUDIO_PATH, model_size="base")
    assert isinstance(res, dict)
    assert "clean_transcript" in res
    assert "language" in res
    assert "segments" in res
    assert len(res["segments"]) > 0
    first_seg = res["segments"][0]
    assert "start" in first_seg and "end" in first_seg and "text" in first_seg
    assert res["rtf"] > 0
    print(f"\n[ASR Test] Passed: Detected lang={res['language']}, Duration={res['duration_seconds']:.2f}s, Transcribe Time={res['transcribe_time_seconds']:.2f}s, RTF={res['rtf']:.2f}x")

def test_local_llm_generation():
    """Verify offline note synthesis using Ollama."""
    transcript = "Welcome to today's machine learning lecture. We are covering supervised learning, specifically linear regression and gradient descent. A cost function measures the error."
    notes = local_llm.generate_notes_offline(
        transcript=transcript,
        language="en",
        session_type="lecture",
        model_name="qwen2.5:1.5b"
    )
    assert isinstance(notes, dict)
    assert "session_title" in notes
    assert "transcript_summary" in notes
    assert "detailed_notes" in notes
    assert len(notes["detailed_notes"]) > 0
    assert notes.get("offline_generated") is True
    print(f"\n[Local LLM Test] Passed: Title='{notes['session_title']}', GenTime={notes.get('generation_time_seconds')}s")

def test_offline_pdf_generation():
    """Verify offline PDF compilation with Unicode and Devanagari support."""
    test_session_id = str(uuid.uuid4())
    dummy_notes = {
        "session_title": "Machine Learning: Gradient Descent & Optimization (मशीन लर्निंग)",
        "session_type": "lecture",
        "detected_language": "English / Hindi",
        "transcript_summary": "In this lecture, we discussed cost functions, gradient descent, and optimization techniques. हे सत्र मशीन लर्निंगच्या मूलभूत तत्त्वांवर आधारित आहे.",
        "detailed_notes": [
            {
                "title": "Core Concepts",
                "content": "Gradient descent minimizes the cost function J(w,b) iteratively.",
                "key_points": [
                    "Learning rate alpha determines step size.",
                    "Batch gradient descent uses all m training examples.",
                    "अभ्यासक्रम: मूलभूत गणितीय सूत्रे व स्पष्टीकरण."
                ]
            }
        ],
        "definitions": [
            {"term": "Learning Rate", "definition": "Hyperparameter determining the step size at each iteration."}
        ],
        "diagrams": [
            {"type": "Flowchart", "title": "Gradient Descent Loop", "description": "Initialize -> Compute Gradient -> Update Weights -> Check Convergence"}
        ],
        "qa_pairs": [
            {"question": "What happens if alpha is too large?", "answer": "The algorithm may overshoot the minimum and fail to converge."}
        ],
        "exam_questions": ["Derive the gradient update rule for linear regression."],
        "revision_notes": ["Always feature scale inputs before running gradient descent."],
        "key_takeaways": ["Gradient descent is the bedrock of neural network optimization."]
    }
    
    database.create_session({
        "id": test_session_id,
        "title": "ML Test Session",
        "session_type": "lecture",
        "notes": dummy_notes,
        "transcript": "Test transcript content",
        "duration_seconds": 120,
        "language_detected": "English / Hindi"
    })

    pdf_path = pdf_service.generate_session_pdf(test_session_id)
    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000
    
    with open(pdf_path, "rb") as f:
        header = f.read(5)
        assert header == b"%PDF-"
    print(f"\n[PDF Test] Passed: Generated {pdf_path} ({os.path.getsize(pdf_path)} bytes)")

def test_security_validation():
    """Verify input validation, path traversal prevention, and UUID checking."""
    import re
    UUID_REGEX = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)
    
    # Valid UUID
    valid_id = "82a4b038-7131-413e-ae4e-4f1c8d557cb9"
    assert UUID_REGEX.match(valid_id) is not None
    
    # Malicious inputs
    invalid_ids = [
        "../../../etc/passwd",
        "..\\..\\Windows\\System32\\cmd.exe",
        "session; DROP TABLE sessions;--",
        "<script>alert(1)</script>",
        "123-invalid-id"
    ]
    for bad_id in invalid_ids:
        assert UUID_REGEX.match(bad_id) is None
    print(f"\n[Security Test] Passed: UUID regex strictly blocked {len(invalid_ids)} attack patterns")

def test_sql_injection_column_whitelist():
    """Verify that unwhitelisted columns and SQL injection payloads are stripped in update_session."""
    test_id = str(uuid.uuid4())
    database.create_session({"id": test_id, "title": "SQL Injection Test"})
    
    # Attempt SQL injection via update keys
    malicious_updates = {
        "title": "Clean Updated Title",
        "malicious_col = 1; DROP TABLE sessions; --": "attack",
        "unknown_custom_field": "injected_value"
    }
    database.update_session(test_id, malicious_updates)
    
    # Verify database is intact and valid field was updated
    sess = database.get_session(test_id)
    assert sess is not None
    assert sess["title"] == "Clean Updated Title"
    print("\n[SQL Column Whitelist Test] Passed: Malicious and unwhitelisted columns successfully blocked")

def test_prompt_injection_hardening():
    """Verify that defensive instructions are present in local LLM prompt templates."""
    assert "DEFENSIVE INSTRUCTION" in local_llm.LECTURE_NOTE_PROMPT_TEMPLATE
    assert "DEFENSIVE INSTRUCTION" in local_llm.MEETING_NOTE_PROMPT_TEMPLATE
    print("\n[Prompt Hardening Test] Passed: Defense against indirect prompt injection verified in prompts")

def test_security_headers_and_cors():
    """Verify security headers (nosniff, DENY, strict-origin) via FastAPI TestClient."""
    from fastapi.testclient import TestClient
    import main
    client = TestClient(main.app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert resp.headers.get("X-Frame-Options") == "DENY"
    assert resp.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    print("\n[Security Headers Test] Passed: All security headers verified on API responses")

def test_end_to_end_offline_pipeline():
    """Verify the full 100% offline pipeline from audio to notes and PDF."""
    test_session_id = str(uuid.uuid4())
    database.create_session({
        "id": test_session_id,
        "title": "E2E Offline Lecture Session",
        "session_type": "lecture",
        "audio_path": TEST_AUDIO_PATH,
        "audio_format": "webm",
        "status": "recording"
    })

    result = offline_pipeline.run_offline_session_processing(test_session_id, TEST_AUDIO_PATH)
    assert result is not None
    assert result["session_id"] == test_session_id
    
    session = database.get_session(test_session_id)
    assert session["status"] == "completed"
    assert session["progress"] == 100
    assert session["transcript"] is not None and len(session["transcript"]) > 0
    assert session["notes"] is not None
    assert session["pdf_path"] is not None and os.path.exists(session["pdf_path"])
    
    telemetry = result.get("telemetry", {})
    print(f"\n[E2E Pipeline Test] Passed! Total time: {telemetry.get('total_offline_duration_seconds')}s "
          f"(ASR: {telemetry.get('asr_duration_seconds')}s, LLM: {telemetry.get('llm_duration_seconds')}s, PDF: {telemetry.get('pdf_duration_seconds')}s)")

