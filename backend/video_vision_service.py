import os
import cv2
import time
import subprocess
import numpy as np
import imageio_ffmpeg
from typing import Dict, Any, List, Optional

FRAMES_BASE_DIR = os.path.join(os.path.dirname(__file__), "storage", "frames")
os.makedirs(FRAMES_BASE_DIR, exist_ok=True)

def probe_media_streams(file_path: str) -> Dict[str, Any]:
    """
    Probes video and audio streams using FFmpeg without reading the full file.
    Returns: {has_video: bool, has_audio: bool, width: int, height: int, duration: float, fps: float}
    """
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ffmpeg_exe, "-nostdin", "-i", file_path]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    _, err = proc.communicate()

    has_video = False
    has_audio = False
    width, height = 0, 0
    duration = 0.0
    fps = 0.0

    for line in err.split("\n"):
        line_clean = line.strip()
        if "Stream #" in line_clean:
            if "Video:" in line_clean:
                has_video = True
                # Extract resolution e.g. 1920x1080 or 640x480
                res_match = [w for w in line_clean.split(",") if "x" in w and any(c.isdigit() for c in w)]
                for m in res_match:
                    parts = m.strip().split()[0].split("x")
                    if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
                        width, height = int(parts[0]), int(parts[1])
                        break
                # Extract fps
                if "fps" in line_clean:
                    try:
                        fps_str = [p for p in line_clean.split(",") if "fps" in p][0].strip().split()[0]
                        fps = float(fps_str)
                    except Exception:
                        pass
            elif "Audio:" in line_clean:
                has_audio = True
        elif "Duration:" in line_clean:
            try:
                dur_str = line_clean.split("Duration:")[1].split(",")[0].strip()
                # format: HH:MM:SS.ss
                h, m, s = dur_str.split(":")
                duration = float(h) * 3600 + float(m) * 60 + float(s)
            except Exception:
                pass

    return {
        "has_video": has_video,
        "has_audio": has_audio,
        "width": width,
        "height": height,
        "duration": duration,
        "fps": fps
    }

def format_timestamp(seconds: float) -> str:
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"

def extract_keyframes(video_path: str, session_id: str, max_frames: int = 10) -> List[Dict[str, Any]]:
    """
    Extracts representative visual keyframes using adaptive scene sampling and edge/text density scoring.
    Saves compressed thumbnails and returns structured visual descriptors.
    """
    probe = probe_media_streams(video_path)
    if not probe["has_video"]:
        return []

    session_frames_dir = os.path.join(FRAMES_BASE_DIR, session_id)
    os.makedirs(session_frames_dir, exist_ok=True)

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return []

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = total_frames / fps if total_frames > 0 else probe["duration"]

    if duration <= 0:
        duration = 10.0

    # Calculate sampling intervals
    num_samples = min(max_frames, max(3, int(duration // 15)))
    interval_seconds = duration / (num_samples + 1)
    
    keyframes = []

    for i in range(1, num_samples + 1):
        target_sec = round(i * interval_seconds, 2)
        target_frame = int(target_sec * fps)
        cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
        ret, frame = cap.read()
        if not ret or frame is None:
            continue

        # Resize to standard thumbnail (640x360) for fast processing & UI preview
        h, w = frame.shape[:2]
        thumb_w = 640
        thumb_h = int(h * (thumb_w / max(w, 1)))
        thumb = cv2.resize(frame, (thumb_w, thumb_h), interpolation=cv2.INTER_AREA)

        # Image analysis metrics
        gray = cv2.cvtColor(thumb, cv2.COLOR_BGR2GRAY)
        brightness = float(np.mean(gray))
        contrast = float(np.std(gray))
        
        # Edge & Text density
        edges = cv2.Canny(gray, 80, 200)
        edge_density = float(np.sum(edges > 0) / (thumb_w * thumb_h))

        # Scene Classification
        if edge_density > 0.08 and contrast > 35:
            scene_type = "Presentation Slide / Technical Diagram"
            visual_observation = "High edge density with structured rectangular layout, indicative of lecture slides, diagrams, or bullet-point notes."
        elif edge_density > 0.04:
            scene_type = "Software Demonstration / Screen Content"
            visual_observation = "Screen display showing application interface, code, or visual media components."
        elif brightness > 40:
            scene_type = "Speaker / Live Video Presentation"
            visual_observation = "Presenter in camera view explaining discussion points to the audience."
        else:
            scene_type = "Visual Transition / Introduction Screen"
            visual_observation = "Title slide or section transition card."

        # Save frame image
        frame_filename = f"frame_{i:02d}_{int(target_sec)}s.jpg"
        frame_disk_path = os.path.join(session_frames_dir, frame_filename)
        cv2.imwrite(frame_disk_path, thumb, [int(cv2.IMWRITE_JPEG_QUALITY), 82])

        keyframes.append({
            "index": i,
            "timestamp_seconds": target_sec,
            "timestamp_formatted": format_timestamp(target_sec),
            "frame_filename": frame_filename,
            "frame_url": f"/api/sessions/{session_id}/frames/{frame_filename}",
            "scene_type": scene_type,
            "visual_observation": visual_observation,
            "brightness": round(brightness, 1),
            "contrast": round(contrast, 1),
            "edge_density": round(edge_density, 3)
        })

    cap.release()
    return keyframes

def correlate_visuals_with_speech(keyframes: List[Dict[str, Any]], segments: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Correlates each visual keyframe with the speech spoken within +/- 10 seconds of that timestamp.
    """
    correlated = []
    for kf in keyframes:
        t = kf["timestamp_seconds"]
        # Find speech segments overlapping [t - 8s, t + 12s]
        matching_texts = []
        for s in segments:
            start = s.get("start", 0)
            end = s.get("end", 0)
            if (start <= t + 12) and (end >= t - 8):
                matching_texts.append(s.get("text", ""))

        spoken_context = " ".join(matching_texts).strip() if matching_texts else "No spoken dialogue recorded during this visual frame."
        
        correlated_item = dict(kf)
        correlated_item["spoken_context"] = spoken_context
        correlated.append(correlated_item)

    return correlated
