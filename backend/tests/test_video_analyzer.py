import os
import sys
import uuid
import json
import pytest
import numpy as np
import cv2
from unittest.mock import patch
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database
import local_llm
import video_url_service
import video_vision_service
import video_intelligence
import video_pipeline
from main import app, FRAMES_DIR, RECORDINGS_DIR

client = TestClient(app)

def create_synthetic_mp4(filepath: str, duration_sec: int = 3, fps: int = 24, width: int = 320, height: int = 240):
    """Generates a small valid MP4 video with 2 distinct scene cuts for testing."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(filepath, fourcc, fps, (width, height))
    
    total_frames = duration_sec * fps
    cut_frame = total_frames // 2

    for f in range(total_frames):
        if f < cut_frame:
            # Scene 1: Dark blue background with text
            img = np.zeros((height, width, 3), dtype=np.uint8)
            img[:] = (120, 40, 20)
            cv2.putText(img, "Scene 1: Introduction", (20, 100), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        else:
            # Scene 2: Bright amber background with high edge density (slide / diagram)
            img = np.zeros((height, width, 3), dtype=np.uint8)
            img[:] = (40, 180, 240)
            cv2.rectangle(img, (40, 40), (280, 200), (0, 0, 0), 2)
            cv2.putText(img, "Scene 2: Architecture", (50, 120), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2)
        out.write(img)
    out.release()
    return filepath

# --------------------------------------------------------------------------
# Test 1: Database Schema for Video Analyzer
# --------------------------------------------------------------------------
def test_video_analyzer_database_schema():
    """Verify video_url, analysis_type, and video_analysis JSON in database."""
    database.init_db()
    test_id = str(uuid.uuid4())
    session_data = {
        "id": test_id,
        "title": "Machine Learning Lecture 01",
        "session_type": "video_analyzer",
        "recording_mode": "video",
        "analysis_type": "video",
        "video_url": "https://www.youtube.com/watch?v=sample123",
        "duration_seconds": 180,
        "video_analysis": {
            "video_overview": {"title": "ML Lecture 01", "duration_formatted": "03:00"},
            "detailed_summary": {"short_summary": "Introduction to neural networks."}
        }
    }
    created = database.create_session(session_data)
    assert created is not None
    assert created["analysis_type"] == "video"
    assert created["video_url"] == "https://www.youtube.com/watch?v=sample123"

    # Verify retrieval parses JSON into dictionary
    fetched = database.get_session(test_id)
    assert fetched is not None
    assert isinstance(fetched["video_analysis"], dict)
    assert fetched["video_analysis"]["video_overview"]["title"] == "ML Lecture 01"

    # Verify listing
    sessions = database.list_sessions()
    match = next((s for s in sessions if s["id"] == test_id), None)
    assert match is not None
    assert match["analysis_type"] == "video"
    assert match["video_url"] == "https://www.youtube.com/watch?v=sample123"

    # Cleanup
    database.delete_session(test_id)

# --------------------------------------------------------------------------
# Test 2: SSRF Security Validation
# --------------------------------------------------------------------------
def test_ssrf_security_validation():
    """Ensure SSRF validator strictly blocks loopback, private ranges, metadata, and protocols."""
    blocked_urls = [
        "http://localhost:8000/api/health",
        "http://127.0.0.1:8000/secret",
        "http://127.0.0.1/",
        "http://0.0.0.0:8000",
        "http://10.0.0.1/admin",
        "http://192.168.1.1/router",
        "http://172.16.0.10/internal",
        "http://169.254.169.254/latest/meta-data/",
        "ftp://example.com/file.mp4",
        "file:///etc/passwd",
        "gopher://evil.com/"
    ]
    for url in blocked_urls:
        safe, err = video_url_service.validate_url_ssrf(url)
        assert safe is False, f"URL should be blocked: {url}"
        assert len(err) > 0

    # Public valid domains should pass DNS validation
    safe, err = video_url_service.validate_url_ssrf("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    assert safe is True, f"Legitimate URL was blocked: {err}"

# --------------------------------------------------------------------------
# Test 3: OpenCV Video Probing and Keyframe Extraction
# --------------------------------------------------------------------------
def test_video_vision_service_keyframes(tmp_path):
    """Verify video stream probing and OpenCV keyframe extraction with scene cut detection."""
    test_mp4 = str(tmp_path / "test_synth.mp4")
    create_synthetic_mp4(test_mp4, duration_sec=3, fps=24)

    # 1. Probe streams
    probe = video_vision_service.probe_media_streams(test_mp4)
    assert probe["has_video"] is True
    assert probe["duration"] > 2.0
    assert probe["width"] == 320
    assert probe["height"] == 240

    # 2. Extract keyframes
    test_session_id = str(uuid.uuid4())
    database.create_session({"id": test_session_id, "title": "Test Keyframe Extraction"})
    frames_out_dir = os.path.join(FRAMES_DIR, test_session_id)

    dummy_segments = [
        {"start": 0.5, "end": 1.2, "text": "Welcome to our introductory session."},
        {"start": 1.8, "end": 2.5, "text": "Here is the architectural overview."}
    ]

    result_keyframes = video_vision_service.extract_keyframes(
        video_path=test_mp4,
        session_id=test_session_id,
        max_frames=5
    )

    correlated = video_vision_service.correlate_visuals_with_speech(
        result_keyframes,
        dummy_segments
    )

    assert len(correlated) >= 1

    first_kf = correlated[0]
    assert "timestamp_formatted" in first_kf
    assert "scene_type" in first_kf
    assert "frame_filename" in first_kf

    # Check generated thumbnail on disk
    thumb_path = os.path.join(frames_out_dir, first_kf["frame_filename"])
    assert os.path.exists(thumb_path)
    assert os.path.getsize(thumb_path) > 100

    # Cleanup directory
    database.delete_session(test_session_id)
    assert not os.path.exists(frames_out_dir)

# --------------------------------------------------------------------------
# Test 4: Video Intelligence Prompt & Grounded Evidence Separation
# --------------------------------------------------------------------------
def test_video_intelligence_evidence_separation():
    """Verify AI prompt structures explicit messages vs inferred messages."""
    prompt = video_intelligence.VIDEO_ANALYZER_PROMPT
    assert "explicitly_stated_messages" in prompt
    assert "ai_inferred_messages" in prompt
    assert "GROUNDING & TRUTH RULES" in prompt

    # Test safe_parse_json handles markdown wrapped json
    raw_markdown = """```json
    {
        "video_overview": {
            "title": "Quantum Computing 101",
            "duration_formatted": "15:00",
            "main_topic": "Qubits and Entanglement",
            "category": "Educational",
            "language": "en",
            "short_overview": "A clear walkthrough of quantum principles."
        },
        "creator_communication": {
            "central_message": "Quantum systems offer exponential speedup.",
            "explicitly_stated_messages": [
                {
                    "statement": "Superposition allows qubits to evaluate multiple states.",
                    "evidence": "As stated at 02:15"
                }
            ],
            "ai_inferred_messages": [
                {
                    "inference": "The creator is preparing viewers for advanced algorithmic courses.",
                    "supporting_evidence": "Emphasizes future prerequisite material repeatedly."
                }
            ]
        }
    }
    ```"""

    parsed = local_llm.safe_parse_json(raw_markdown)
    assert parsed["video_overview"]["title"] == "Quantum Computing 101"
    assert len(parsed["creator_communication"]["explicitly_stated_messages"]) == 1
    assert parsed["creator_communication"]["explicitly_stated_messages"][0]["evidence"] == "As stated at 02:15"
    assert len(parsed["creator_communication"]["ai_inferred_messages"]) == 1

# --------------------------------------------------------------------------
# Test 5: API Endpoints (Upload, Link SSRF, Frame Security)
# --------------------------------------------------------------------------
def test_api_upload_video_rejected_extension():
    """Test POST /api/video/upload rejects unsupported extension."""
    fake_file = ("bad_script.bat", b"echo evil", "text/plain")
    response = client.post("/api/video/upload", files={"file": fake_file})
    assert response.status_code == 400
    assert "Unsupported video format" in response.json()["detail"]

def test_api_upload_video_valid(tmp_path):
    """Test POST /api/video/upload succeeds for valid MP4."""
    test_mp4 = str(tmp_path / "valid_test.mp4")
    create_synthetic_mp4(test_mp4, duration_sec=1, fps=10)

    with open(test_mp4, "rb") as f:
        file_bytes = f.read()

    with patch("main.run_video_background_task") as mock_task:
        response = client.post(
            "/api/video/upload",
            files={"file": ("valid_test.mp4", file_bytes, "video/mp4")},
            data={"title": "Test Synthetic Video"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "session_id" in data
        assert data["status"] == "processing"
        assert data["title"] == "Test Synthetic Video"

        # Cleanup session
        session_id = data["session_id"]
        client.delete(f"/api/sessions/{session_id}")

def test_api_analyze_link_ssrf_blocked():
    """Test POST /api/video/analyze-link rejects private IP / localhost."""
    response = client.post(
        "/api/video/analyze-link",
        json={"url": "http://127.0.0.1:8000/api/health"}
    )
    assert response.status_code == 400
    assert "rejected" in response.json()["detail"].lower()

def test_api_frame_serving_security():
    """Test directory traversal prevention on GET /api/sessions/{id}/frames/{filename}."""
    fake_session_id = "test-session-123"
    
    # Invalid filename traversal attempt
    response = client.get(f"/api/sessions/{fake_session_id}/frames/../../etc/passwd")
    assert response.status_code in [400, 404]

    # Malformed filename
    response = client.get(f"/api/sessions/{fake_session_id}/frames/bad_name.sh")
    assert response.status_code == 400
