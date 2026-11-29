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

def test_screen_recording_database_schema():
    """Verify recording_mode, has_video, video_path, and file_size in database schema."""
    database.init_db()
    test_id = str(uuid.uuid4())
    session_data = {
        "id": test_id,
        "title": "Screen Share Meeting",
        "session_type": "meeting",
        "recording_mode": "screen_audio",
        "has_video": 1,
        "video_path": os.path.join(BACKEND_DIR, "storage", "recordings", f"{test_id}.webm"),
        "file_size": 1048576,
        "duration_seconds": 125
    }
    created = database.create_session(session_data)
    assert created is not None
    assert created["recording_mode"] == "screen_audio"
    assert created["has_video"] == 1
    assert created["file_size"] == 1048576

    # Verify update
    database.update_session(test_id, {"title": "Updated Meeting Title", "has_video": 1})
    updated = database.get_session(test_id)
    assert updated["title"] == "Updated Meeting Title"

    # Verify list_sessions includes screen video attributes
    all_sess = database.list_sessions()
    target = next((s for s in all_sess if s["id"] == test_id), None)
    assert target is not None
    assert target["recording_mode"] == "screen_audio"
    assert target["has_video"] == 1

    # Cleanup
    assert database.delete_session(test_id) is True
    print("\n[DB Screen Schema Test] Passed: recording_mode & video metadata verified")

def test_video_audio_extraction():
    """Verify that imageio-ffmpeg decodes WebM video files to 16kHz float32 PCM without error."""
    assert os.path.exists(TEST_AUDIO_PATH), f"Sample media {TEST_AUDIO_PATH} not found"
    audio_pcm = local_asr.decode_audio_to_pcm(TEST_AUDIO_PATH)
    assert audio_pcm is not None
    assert len(audio_pcm) > 0
    duration_sec = len(audio_pcm) / 16000.0
    assert duration_sec > 1.0
    print(f"\n[Video/Audio Extraction Test] Passed: Extracted {len(audio_pcm)} samples ({duration_sec:.2f}s) at 16kHz")

def test_screen_recording_api_endpoints():
    """Verify FastAPI routes for session creation with screen_audio and video retrieval."""
    from fastapi.testclient import TestClient
    import main
    client = TestClient(main.app)

    # 1. Create session with recording_mode='screen_audio'
    resp = client.post("/api/sessions", json={
        "title": "Sprint Planning Screen Recording",
        "session_type": "meeting",
        "recording_mode": "screen_audio"
    })
    assert resp.status_code == 200
    sess = resp.json()
    sess_id = sess["id"]
    assert sess["recording_mode"] == "screen_audio"
    assert sess["has_video"] == 1

    # 2. Test video endpoint (returns 404 before file is uploaded)
    vid_resp = client.get(f"/api/sessions/{sess_id}/video")
    assert vid_resp.status_code == 404 # file not uploaded yet

    # Cleanup
    database.delete_session(sess_id)
    print("\n[API Screen Endpoint Test] Passed: /api/sessions accepts recording_mode='screen_audio'")

def test_meeting_intelligence_reference_scenario():
    """
    Phase 12 Reference Scenario Test:
    Verify AI extraction of Sujal, Shagun, Friday deadline, Monday next meeting, and project objective.
    """
    sample_transcript = (
        "Hello everyone. Today we are discussing our AI project. "
        "Sujal will handle the backend development. "
        "Shagun will work on the frontend design. "
        "We need to complete the first prototype by Friday. "
        "Next meeting will be scheduled for Monday. "
        "Our main objective is to develop an AI-powered application that can analyze lecture recordings and generate structured notes."
    )

    notes = local_llm.generate_notes_offline(
        transcript=sample_transcript,
        language="en",
        session_type="meeting",
        model_name="qwen2.5:1.5b"
    )

    assert isinstance(notes, dict)
    assert "session_title" in notes
    assert "transcript_summary" in notes

    # Check that title or summary mentions AI / Project
    assert "ai" in notes["session_title"].lower() or "project" in notes["session_title"].lower()

    # Check responsibilities
    resp_list = notes.get("responsibilities", [])
    combined_resp_text = " ".join([str(r) for r in resp_list]).lower()
    
    # Check Sujal & Shagun presence in responsibilities or action items
    has_sujal = "sujal" in combined_resp_text or any("sujal" in str(a).lower() for a in notes.get("meeting_action_items", []))
    has_shagun = "shagun" in combined_resp_text or any("shagun" in str(a).lower() for a in notes.get("meeting_action_items", []))
    assert has_sujal, "Sujal should be extracted as responsible for backend development"
    assert has_shagun, "Shagun should be extracted as responsible for frontend design"

    # Check deadlines (Friday)
    deadlines = notes.get("deadlines", [])
    combined_deadline_text = " ".join([str(d) for d in deadlines]).lower()
    has_friday = "friday" in combined_deadline_text or any("friday" in str(a).lower() for a in notes.get("meeting_action_items", []))
    assert has_friday, "Friday deadline should be extracted"

    # Check next meeting (Monday)
    next_meet = str(notes.get("next_meeting", "")).lower()
    has_monday = "monday" in next_meet or "monday" in notes.get("transcript_summary", "").lower()
    assert has_monday, "Monday next meeting should be extracted"

    print(f"\n[Meeting Reference Test] Passed! Title='{notes['session_title']}'")
    print(f" - Responsibilities: {resp_list}")
    print(f" - Deadlines: {deadlines}")
    print(f" - Next Meeting: {notes.get('next_meeting')}")
    print(f" - Summary: {notes.get('transcript_summary')[:100]}...")

def test_meeting_pdf_compilation():
    """Verify ReportLab compiles meetings with discussion points, responsibilities, and timeline."""
    test_id = str(uuid.uuid4())
    meeting_notes = {
        "session_title": "AI Project Development Discussion",
        "session_type": "meeting",
        "detected_language": "en",
        "transcript_summary": "The team discussed the development of an AI-powered lecture analysis application and divided responsibilities between backend and frontend development.",
        "discussion_points": [
            "Backend development architecture",
            "Frontend interface design",
            "First prototype development",
            "Project timeline and milestones",
            "Next team sync meeting"
        ],
        "responsibilities": [
            {"person": "Sujal", "responsibility": "Backend development & local AI models"},
            {"person": "Shagun", "responsibility": "Frontend design & screen recording UI"}
        ],
        "deadlines": [
            {"item": "First Prototype", "deadline": "Friday"}
        ],
        "next_meeting": "Monday at 10:00 AM",
        "key_takeaways": [
            "Develop an AI-powered application that can analyze lecture recordings and generate structured notes."
        ],
        "meeting_decisions": [
            "Adopt 100% offline-first architecture with Faster-Whisper and Ollama.",
            "Complete prototype deliverables by Friday."
        ],
        "meeting_action_items": [
            {"task": "Build backend media extraction", "assignee": "Sujal", "deadline": "Friday", "priority": "High"},
            {"task": "Design screen recorder preview", "assignee": "Shagun", "deadline": "Friday", "priority": "High"}
        ]
    }

    database.create_session({
        "id": test_id,
        "title": "AI Project Meeting",
        "session_type": "meeting",
        "notes": meeting_notes,
        "recording_mode": "screen_audio",
        "has_video": 1,
        "duration_seconds": 180,
        "language_detected": "English"
    })

    pdf_path = pdf_service.generate_session_pdf(test_id)
    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000
    with open(pdf_path, "rb") as f:
        header = f.read(5)
        assert header == b"%PDF-"
    print(f"\n[Meeting PDF Test] Passed: Generated {pdf_path} ({os.path.getsize(pdf_path)} bytes)")

    # Cleanup
    database.delete_session(test_id)
