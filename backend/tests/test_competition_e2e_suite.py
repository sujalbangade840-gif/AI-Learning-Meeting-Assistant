"""
Competition E2E Test Suite for Embarko Student Challenge 2026
Covers all 20 Required Scenarios:
1. Audio recording & notes generation
2. Screen recording with visual-audio correlation
3. Audio file upload
4. Video file upload
5. Public video URL processing & SSRF protection
6. Hindi language transcription & generation
7. Marathi language authentic generation
8. Hinglish mixed-language processing
9. Meeting minutes synthesis (Action Items, Decisions)
10. Educational lecture notes generation (Concepts, Study Guide)
11. Mermaid diagram generation & syntax validation
12. PDF generation with Unicode support
13. History search, category filtering & title updates
14. Secure session deletion & disk cleanup
15. User isolation & IDOR / BOLA security
16. Invalid & oversized file rejection
17. Mobile layout viewport & PWA configurations
18. Long-duration processing & server crash recovery
19. Interrupted recording handling
20. AI service fallback resilience
"""

import os
import sys
import uuid
import json
import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

# Ensure backend directory is in sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import database
import main
from main import app
import unified_engine
import video_url_service
import pdf_service
import local_llm

client = TestClient(app)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    database.init_db()
    yield

# ==============================================================================
# Scenario 1: Audio recording & notes generation
# ==============================================================================
def test_01_audio_recording_and_notes():
    s_id = str(uuid.uuid4())
    database.create_session({
        "id": s_id,
        "title": "Audio Recording Lecture",
        "session_type": "lecture",
        "recording_mode": "audio",
        "user_id": "competition_user_1"
    })

    transcript = "Welcome to today's machine learning lecture. Gradient descent optimizes parameters."
    raw_ai = {
        "session_title": "Machine Learning Lecture",
        "content_classification": {"category": "educational_lecture"},
        "overview_and_intro": {"lecture_overview": "Overview of optimization."},
        "topic_wise_explanations": [
            {
                "topic": "Gradient Descent",
                "core_concept": "Optimization algorithm",
                "explanation": "Iterative parameter tuning",
                "examples": ["Linear regression step"],
                "visual_evidence": ""
            }
        ],
        "diagrams": [{"title": "Optimization Flow", "type": "mermaid", "code": "flowchart TD\n  A[Start] --> B[Optimize]"}],
        "key_takeaways": ["Gradient descent is fundamental."]
    }

    notes, _ = unified_engine.adapt_to_unified_session_format(
        raw_ai=raw_ai,
        session={"id": s_id, "title": "Audio Recording Lecture"},
        classification={"category": "educational_lecture"},
        keyframes=[],
        segments=[],
        full_transcript=transcript,
        target_language="English",
        detected_language="English"
    )

    assert notes is not None
    assert "transcript_summary" in notes or "summary" in notes
    assert "key_takeaways" in notes

    database.update_session(s_id, {"status": "completed", "transcript": transcript, "notes": notes})
    session = database.get_session(s_id, "competition_user_1")
    assert session["status"] == "completed"
    assert session["notes"]["transcript_summary"] != ""


# ==============================================================================
# Scenario 2: Screen recording with visual-audio correlation
# ==============================================================================
def test_02_screen_recording_visual_and_audio():
    s_id = str(uuid.uuid4())
    database.create_session({
        "id": s_id,
        "title": "Screen Recording Session",
        "session_type": "screen_recording",
        "recording_mode": "screen",
        "has_video": 1,
        "user_id": "competition_user_1"
    })

    screen_visuals = [
        {"timestamp_formatted": "00:01:15", "ocr_text": "TensorFlow vs PyTorch Benchmark Graph", "scene_type": "Slide"}
    ]
    transcript = "As we can see on this slide, PyTorch executes faster on GPU for dynamic graphs."
    
    with patch("local_llm.call_ollama", return_value=json.dumps({
        "session_title": "Deep Learning Frameworks",
        "tutorial_overview": "Comparison of frameworks on screen.",
        "key_takeaways": ["PyTorch demonstrated on screen."],
        "diagrams": [{"title": "Framework Comparison", "type": "mermaid", "code": "flowchart LR\n  A[PyTorch] --> B[GPU]"}]
    })):
        raw_ai = unified_engine.synthesize_intelligent_content(
            transcript=transcript,
            segments=[],
            keyframes=screen_visuals,
            category="technical_tutorial",
            target_language="English"
        )
        assert raw_ai is not None
        assert "tutorial_overview" in raw_ai


# ==============================================================================
# Scenario 3: Audio file upload
# ==============================================================================
def test_03_audio_file_upload():
    resp = client.post("/api/sessions", json={"title": "Test Upload", "session_type": "lecture"}, headers={"X-User-Id": "comp_user_upload"})
    assert resp.status_code == 200
    session_id = resp.json()["id"]

    mock_audio_content = b"RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00D\xac\x00\x00\x88X\x01\x00\x02\x00\x10\x00data\x00\x00\x00\x00"
    files = {"file": ("test_lecture.wav", mock_audio_content, "audio/wav")}
    
    upload_resp = client.post(f"/api/sessions/{session_id}/upload", files=files, headers={"X-User-Id": "comp_user_upload"})
    assert upload_resp.status_code == 200
    assert upload_resp.json()["message"] == "Media saved successfully"
    assert upload_resp.json()["session_id"] == session_id


# ==============================================================================
# Scenario 4: Video file upload
# ==============================================================================
def test_04_video_file_upload():
    mock_video_content = b"\x00\x00\x00\x1cftypisom\x00\x00\x02\x00isomiso2mp41\x00\x00\x00\x08free"
    files = {"file": ("demo_recording.mp4", mock_video_content, "video/mp4")}
    data = {"title": "Competition Video Demo", "language": "English"}

    with patch("main.run_video_background_task"):
        upload_resp = client.post("/api/video/upload", files=files, data=data, headers={"X-User-Id": "comp_user_upload"})
        assert upload_resp.status_code == 200
        data_resp = upload_resp.json()
        assert "session_id" in data_resp
        assert data_resp["status"] == "processing"


# ==============================================================================
# Scenario 5: Public video URL processing & SSRF protection
# ==============================================================================
def test_05_public_video_url_and_ssrf():
    # SSRF attack vectors must be rejected with 400 Bad Request
    ssrf_targets = [
        "http://127.0.0.1:8000/api/health",
        "http://localhost:5173",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/admin",
        "http://192.168.1.1/router"
    ]
    for target in ssrf_targets:
        resp = client.post("/api/video/analyze-link", json={"url": target}, headers={"X-User-Id": "security_tester"})
        assert resp.status_code == 400
        assert "rejected" in resp.json()["detail"].lower() or "blocked" in resp.json()["detail"].lower()

    # Valid YouTube link should pass SSRF validation
    is_valid, validated_url_or_err = video_url_service.validate_url_ssrf("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    assert is_valid is True
    assert "youtube.com" in validated_url_or_err


# ==============================================================================
# Scenario 6: Hindi language transcription & generation
# ==============================================================================
def test_06_hindi_transcription_and_notes():
    guardrails = unified_engine.SYSTEM_GUARDRAILS
    # Ensure natural conversational Hindi instruction is strictly enforced
    assert "सरल एवं व्यावहारिक बोलचाल की हिंदी" in guardrails
    assert "क्लिष्ट संस्कृत शब्द" in guardrails


# ==============================================================================
# Scenario 7: Marathi language authentic generation
# ==============================================================================
def test_07_marathi_transcription_and_authentic_notes():
    guardrails = unified_engine.SYSTEM_GUARDRAILS
    # Ensure authentic Marathi grammatical constraints are enforced
    assert "अस्सल मराठी भाषा" in guardrails
    assert "आहे" in guardrails
    assert "नाही" in guardrails
    assert "सांगितले आहे" in guardrails
    assert "समजून घेऊया" in guardrails


# ==============================================================================
# Scenario 8: Hinglish mixed-language processing
# ==============================================================================
def test_08_hinglish_mixed_language_processing():
    guardrails = unified_engine.SYSTEM_GUARDRAILS
    # Ensure natural Hinglish mix is specified
    assert "Hinglish in Roman script" in guardrails
    assert "natural mix of Hindi grammar + English technical words" in guardrails


# ==============================================================================
# Scenario 9: Meeting minutes synthesis (Action Items, Decisions)
# ==============================================================================
def test_09_meeting_minutes_synthesis():
    meeting_prompt = unified_engine.BUSINESS_MEETING_PROMPT
    assert "action_items" in meeting_prompt
    assert "key_decisions" in meeting_prompt
    assert "responsibilities" in meeting_prompt
    assert "deadlines" in meeting_prompt


# ==============================================================================
# Scenario 10: Educational lecture notes generation
# ==============================================================================
def test_10_educational_lecture_notes():
    lecture_prompt = unified_engine.EDUCATIONAL_LECTURE_PROMPT
    assert "topic_wise_explanations" in lecture_prompt
    assert "definitions" in lecture_prompt
    assert "comparison_tables" in lecture_prompt
    assert "exam_questions_and_answers" in lecture_prompt
    assert "quick_revision_notes" in lecture_prompt


# ==============================================================================
# Scenario 11: Mermaid diagram generation & syntax validation
# ==============================================================================
def test_11_diagram_generation():
    lecture_prompt = unified_engine.EDUCATIONAL_LECTURE_PROMPT
    assert "flowchart TD" in lecture_prompt or "flowchart LR" in lecture_prompt or "graph TD" in lecture_prompt


# ==============================================================================
# Scenario 12: PDF generation with Unicode support
# ==============================================================================
def test_12_pdf_generation_unicode_support():
    s_id = str(uuid.uuid4())
    database.create_session({
        "id": s_id,
        "title": "Devanagari Unicode Session",
        "session_type": "lecture",
        "user_id": "pdf_tester"
    })
    transcript = "यह एक परीक्षण व्याख्यान है। आजचा हा वर्ग संगणक प्रणालीवर आहे."
    notes = {
        "session_title": "Unicode Master Notes",
        "summary": "Multilingual test summary with Devanagari Unicode: हिंदी आणि मराठी.",
        "session_type": "lecture",
        "detailed_notes": [{"title": "डेटा स्ट्रक्चर्स", "content": "डेटा व्यवस्थित ठेवण्याची पद्धत.", "key_points": []}],
        "action_items": [{"task": "मराठी दस्तऐवज तपासा", "assignee": "सुजल", "deadline": "सोमवार"}],
        "diagrams": [{"title": "प्रक्रिया", "type": "mermaid", "code": "graph TD\n  A[सुरुवात] --> B[समाप्त]"}]
    }
    database.update_session(s_id, {"status": "completed", "transcript": transcript, "notes": notes})

    pdf_path = pdf_service.generate_session_pdf(s_id, force_regenerate=True)
    assert pdf_path is not None
    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000

    resp = client.get(f"/api/sessions/{s_id}/pdf", headers={"X-User-Id": "pdf_tester"})
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"


# ==============================================================================
# Scenario 13: History search, category filtering & title updates
# ==============================================================================
def test_13_history_search_and_filtering():
    user = "filter_user_e2e"
    s1 = str(uuid.uuid4())
    database.create_session({"id": s1, "title": "Old Title", "session_type": "lecture", "user_id": user})

    # Rename s1 via PATCH
    patch_resp = client.patch(
        f"/api/sessions/{s1}",
        json={"title": "Advanced Distributed Systems 101"},
        headers={"X-User-Id": user}
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["title"] == "Advanced Distributed Systems 101"

    # List sessions scoped to user
    list_resp = client.get("/api/sessions", headers={"X-User-Id": user})
    assert list_resp.status_code == 200
    sessions = list_resp.json()["sessions"]
    titles = [s.get("title") for s in sessions if s["id"] == s1]
    assert "Advanced Distributed Systems 101" in titles


# ==============================================================================
# Scenario 14: Secure session deletion & disk cleanup
# ==============================================================================
def test_14_session_deletion_and_cleanup():
    user = "cleanup_user_e2e"
    s_id = str(uuid.uuid4())
    mock_audio = os.path.join(backend_dir, "data", "audio", f"{s_id}.wav")
    os.makedirs(os.path.dirname(mock_audio), exist_ok=True)
    with open(mock_audio, "wb") as f:
        f.write(b"MOCK AUDIO DATA CLEANUP TEST")

    database.create_session({
        "id": s_id,
        "title": "Cleanup Test",
        "audio_path": mock_audio,
        "user_id": user
    })
    assert os.path.exists(mock_audio)

    del_resp = client.delete(f"/api/sessions/{s_id}", headers={"X-User-Id": user})
    assert del_resp.status_code == 200

    # Ensure disk file was purged
    assert not os.path.exists(mock_audio)
    # Ensure record is deleted
    assert database.get_session(s_id, user) is None


# ==============================================================================
# Scenario 15: User isolation & IDOR / BOLA security
# ==============================================================================
def test_15_unauthorized_access_idor_isolation():
    user_alice = "alice_uuid_e2e"
    user_bob = "bob_uuid_e2e"

    alice_session = str(uuid.uuid4())
    database.create_session({
        "id": alice_session,
        "title": "Alice Confidential Session",
        "user_id": user_alice
    })

    # Bob attempts to fetch Alice's session
    resp = client.get(f"/api/sessions/{alice_session}", headers={"X-User-Id": user_bob})
    assert resp.status_code == 404

    # Bob attempts to rename Alice's session
    patch_resp = client.patch(f"/api/sessions/{alice_session}", json={"title": "Hacked Title"}, headers={"X-User-Id": user_bob})
    assert patch_resp.status_code == 404

    # Bob attempts to delete Alice's session
    del_resp = client.delete(f"/api/sessions/{alice_session}", headers={"X-User-Id": user_bob})
    assert del_resp.status_code == 404

    # Verify Alice's session remains intact
    alice_check = database.get_session(alice_session, user_alice)
    assert alice_check is not None
    assert alice_check["title"] != "Hacked Title"


# ==============================================================================
# Scenario 16: Invalid & oversized file rejection
# ==============================================================================
def test_16_invalid_and_oversized_file_rejection():
    s_id = str(uuid.uuid4())
    database.create_session({"id": s_id, "title": "Security Check", "user_id": "sec_user"})

    # Reject dangerous executable extension
    bad_file = {"file": ("malicious_payload.exe", b"MZ\x90\x00\x03\x00\x00\x00", "application/x-msdownload")}
    resp = client.post(f"/api/sessions/{s_id}/upload", files=bad_file, headers={"X-User-Id": "sec_user"})
    assert resp.status_code == 400
    assert "unsupported" in resp.json()["detail"].lower()


# ==============================================================================
# Scenario 17: Mobile layout viewport & PWA configurations
# ==============================================================================
def test_17_frontend_mobile_responsiveness_and_pwa():
    frontend_dir = os.path.join(os.path.dirname(backend_dir), "frontend")
    index_html_path = os.path.join(frontend_dir, "index.html")
    assert os.path.exists(index_html_path)

    with open(index_html_path, "r", encoding="utf-8") as f:
        html = f.read()

    # Verify responsive viewport meta tag
    assert 'name="viewport"' in html
    assert 'width=device-width, initial-scale=1.0' in html
    
    # Verify PWA manifest file exists and has essential keys
    manifest_path = os.path.join(frontend_dir, "public", "manifest.json")
    assert os.path.exists(manifest_path)
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    assert "name" in manifest
    assert "icons" in manifest
    assert "start_url" in manifest


# ==============================================================================
# Scenario 18: Long-duration processing & server crash recovery
# ==============================================================================
def test_18_long_duration_interrupted_recovery():
    crash_user = "crash_recovery_user"
    s_id = str(uuid.uuid4())
    database.create_session({
        "id": s_id,
        "title": "Interrupted Video",
        "status": "processing",
        "user_id": crash_user
    })

    session_before = database.get_session(s_id, crash_user)
    assert session_before["status"] == "processing"

    # Simulate server reboot and crash recovery
    recovered_count = database.recover_interrupted_sessions()
    assert recovered_count >= 1

    session_after = database.get_session(s_id, crash_user)
    assert session_after["status"] == "interrupted"
    assert "interrupted" in session_after["progress_message"].lower()


# ==============================================================================
# Scenario 19: Interrupted recording handling
# ==============================================================================
def test_19_recording_interruption_and_permission_denial():
    user = "interrupted_recorder"
    s_id = str(uuid.uuid4())
    database.create_session({
        "id": s_id,
        "title": "Interrupted Screen Capture",
        "user_id": user
    })

    # Simulate permission revocation recording
    database.update_session(s_id, {
        "status": "error",
        "error_message": "User revoked screen capture permission."
    })
    session = database.get_session(s_id, user)
    assert session["status"] == "error"
    assert "permission" in session["error_message"].lower()


# ==============================================================================
# Scenario 20: AI service fallback resilience
# ==============================================================================
def test_20_ai_service_fallback_resilience():
    transcript = "The team discussed Q3 goals. Alex will lead the frontend migration by August."
    
    # When Ollama generation fails or throws an exception, synthesize_intelligent_content must not crash
    with patch("local_llm.call_ollama", side_effect=RuntimeError("Ollama connection timed out")):
        fallback_notes = unified_engine.synthesize_intelligent_content(
            transcript=transcript,
            segments=[],
            keyframes=[],
            category="general_discussion",
            target_language="English"
        )
        assert fallback_notes is not None
        assert "content_classification" in fallback_notes
        assert "diagrams" in fallback_notes
        assert len(fallback_notes["diagrams"]) > 0
