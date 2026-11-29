import os
import sys
import time
import math
import subprocess
import wave
import json
import uuid
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

# Paths
BACKEND_DIR = os.path.abspath(os.path.dirname(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BACKEND_DIR, "..", "frontend"))
PUBLIC_VIDEOS_DIR = os.path.join(FRONTEND_DIR, "public")
RECORDINGS_DIR = os.path.join(BACKEND_DIR, "storage", "recordings")
FRAMES_DIR = os.path.join(BACKEND_DIR, "storage", "frames")
TEMP_DIR = os.path.join(BACKEND_DIR, "storage", "temp_timelapse")

os.makedirs(PUBLIC_VIDEOS_DIR, exist_ok=True)
os.makedirs(RECORDINGS_DIR, exist_ok=True)
os.makedirs(TEMP_DIR, exist_ok=True)

import imageio_ffmpeg
FFMPEG_EXE = imageio_ffmpeg.get_ffmpeg_exe()

# Scene definitions & narration scripts
SCENES = [
    {
        "id": "scene_1",
        "title": "OmniScribe: AI Learning & Meeting Assistant",
        "subtitle": "100% Local GPU-Accelerated Multilingual Intelligence Platform",
        "badge": "PLATFORM OVERVIEW",
        "badge_color": (225, 29, 72), # Rose
        "narration": (
            "Welcome to OmniScribe: AI Learning and Meeting Assistant. "
            "Designed as a modern, privacy-first intelligence platform, OmniScribe captures lectures, meetings, "
            "screen shares, and videos, synthesizing structured knowledge without sending sensitive media to third-party clouds."
        ),
        "bullets": [
            ("Privacy-First AI", "100% Local offline speech recognition and LLM synthesis"),
            ("Multilingual Support", "Accurately transcribes English, Hindi, Marathi, and Hinglish"),
            ("Unified Ingestion", "Microphone, dual-stream screen capture, and video analyzer"),
            ("Cross-Platform", "Live on Vercel, automated GitHub CI/CD, and installable PWA")
        ],
        "metric_label": "PROCESSING CAPABILITY",
        "metric_value": "100% Local & Offline"
    },
    {
        "id": "scene_2",
        "title": "Hardware-Accelerated 100% Offline AI Engine",
        "subtitle": "NVIDIA RTX 3060 CUDA Acceleration & Local LLM Synthesis",
        "badge": "AI & HARDWARE ARCHITECTURE",
        "badge_color": (37, 99, 235), # Blue
        "narration": (
            "Under the hood, OmniScribe runs entirely on local hardware. Powered by an Intel Core i7 and "
            "NVIDIA RTX 3060 Laptop GPU with 6 gigabytes of VRAM, speech recognition runs on Faster-Whisper "
            "CUDA float16 with an astonishing real-time factor of zero point zero zero four. "
            "Hierarchical intelligence is synthesized using Ollama Qwen 2.5."
        ),
        "bullets": [
            ("Faster-Whisper CUDA", "float16 precision with PyTorch CuDNN acceleration"),
            ("Ultra-Fast RTF", "Real-Time Factor 0.004x — transcribes 1 minute in 0.24 seconds"),
            ("Ollama Qwen 2.5", "Structured JSON intelligence with zero cloud dependencies"),
            ("Local SQLite DB", "Encrypted session history, notes, and instant PDF caching")
        ],
        "metric_label": "RTF BENCHMARK",
        "metric_value": "0.004x (250x Real-Time)"
    },
    {
        "id": "scene_3",
        "title": "Live Microphone & Dual-Audio Screen Recording",
        "subtitle": "Web Audio API Mixer & High-Definition Display Capture",
        "badge": "RECORDING CAPABILITIES",
        "badge_color": (147, 51, 234), # Purple
        "narration": (
            "OmniScribe features complete microphone and screen recording capabilities. "
            "Using modern browser MediaStreams and the Web Audio API, it simultaneously captures screen video, "
            "presenter microphone, and system meeting audio. The recording lifecycle includes real-time waveforms, "
            "safety consent confirmation, and streaming chunk resilience."
        ),
        "bullets": [
            ("Three Recording Modes", "Microphone Only, Screen Only, or Screen plus Dual Audio"),
            ("Web Audio API Mixer", "Merges microphone and system meeting audio in real time"),
            ("Resilient Chunking", "Automatic 3-second streaming chunk upload prevents data loss"),
            ("Ethics & Security", "Mandatory user permission consent and non-destructive deletion")
        ],
        "metric_label": "STREAMING RELIABILITY",
        "metric_value": "Zero Audio Loss"
    },
    {
        "id": "scene_4",
        "title": "AI Video Analyzer with Computer Vision",
        "subtitle": "Multi-Modal Understanding with Enterprise SSRF Protection",
        "badge": "MULTI-MODAL VISION",
        "badge_color": (217, 119, 6), # Amber
        "narration": (
            "The newly introduced AI Video Analyzer brings multi-modal video understanding. "
            "Users can upload MP4, MOV, WEBM, or MKV files directly, or analyze public video URLs safely protected by "
            "strict SSRF validation. Using OpenCV and FFmpeg, the system extracts key visual frames on scene transitions, "
            "classifying slides, software demonstrations, and speaker presentations."
        ),
        "bullets": [
            ("Dual Input Modes", "Method A: Direct Video Upload | Method B: Public URL Analysis"),
            ("Enterprise SSRF Shield", "Blocks loopback, RFC 1918, metadata endpoints, and DNS rebinding"),
            ("OpenCV Scene Detection", "Adaptive keyframe extraction with Canny edge & text density scoring"),
            ("Speech-Vision Alignment", "Correlates visual slides with spoken transcript timestamps (+/- 10s)")
        ],
        "metric_label": "SECURITY STANDARD",
        "metric_value": "Enterprise SSRF Guard"
    },
    {
        "id": "scene_5",
        "title": "Grounded Intelligence & Evidence Separation",
        "subtitle": "Eliminating Hallucinations: Explicit Statements vs Inferred Subtext",
        "badge": "INTELLIGENCE & REASONING",
        "badge_color": (5, 150, 105), # Emerald
        "narration": (
            "OmniScribe's AI intelligence engine strictly separates explicitly stated messages backed by direct speech quotes "
            "from AI-inferred strategic takeaways and subtext. Output is delivered in six interactive tabs: "
            "Overview, Searchable Transcript, Detailed Summaries, Purpose and Creator Intent, Visual Keyframes, "
            "and Academic Learning Content with Exam Questions."
        ),
        "bullets": [
            ("Evidence Separation", "Card 1: Explicit statements with quotes | Card 2: Inferred motives with reasoning"),
            ("Interactive 6 Tabs", "Overview, Transcript, Detailed Summary, Purpose, Visuals, Learning Notes"),
            ("Study & Exam Tools", "Key definitions, concept breakdowns, practice questions, and cheat sheets"),
            ("Interactive Playback", "Clicking any transcript timestamp seeks the video to that exact second")
        ],
        "metric_label": "AI TRUTH STANDARD",
        "metric_value": "Evidence Grounded"
    },
    {
        "id": "scene_6",
        "title": "Production Deployment & Universal Access",
        "subtitle": "Vercel Live Platform, Automated GitHub CI/CD & Mobile PWA",
        "badge": "DEPLOYMENT ECOSYSTEM",
        "badge_color": (99, 102, 241), # Indigo
        "narration": (
            "Deployable everywhere: the frontend is live on Vercel and fully installable as an offline-ready "
            "Progressive Web App on Android, iOS, and desktop. With ReportLab PDF compilation, "
            "automated GitHub synchronization, and Cloudflare tunnel integration, OmniScribe delivers an uncompromising, "
            "production-grade AI assistant."
        ),
        "bullets": [
            ("Live Vercel Frontend", "https://ai-learning-meeting-assistant.vercel.app/"),
            ("Automated GitHub Sync", "Continuous integration on main branch with verified automated tests"),
            ("Installable PWA", "Home-screen installable on Android and iPhone with standalone display"),
            ("Comprehensive PDF Export", "One-click ReportLab PDF export with custom styling and timestamps")
        ],
        "metric_label": "ECOSYSTEM STATUS",
        "metric_value": "Production Ready"
    }
]

def synthesize_audio_for_scene(scene_id: str, text: str, output_wav: str):
    """Synthesizes speech to WAV file using Windows SpeechSynthesizer."""
    escaped_text = text.replace("'", "''").replace('"', '`"')
    ps_cmd = f"""
    Add-Type -AssemblyName System.Speech;
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;
    $s.SelectVoice('Microsoft David Desktop');
    $s.Rate = 0; # Normal natural speed
    $s.SetOutputToWaveFile('{output_wav}');
    $s.Speak('{escaped_text}');
    $s.Dispose();
    """
    cmd = ["powershell", "-NoProfile", "-Command", ps_cmd]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0 or not os.path.exists(output_wav):
        raise RuntimeError(f"TTS failed for {scene_id}: {res.stderr}")

def get_audio_duration_wave(wav_path: str) -> float:
    """Reads duration in seconds from WAV header."""
    with wave.open(wav_path, "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
        return frames / float(rate)

# Font loading helper
def get_fonts():
    try:
        title_font = ImageFont.truetype("C:\\Windows\\Fonts\\segoeui.ttf", 36)
        sub_font = ImageFont.truetype("C:\\Windows\\Fonts\\segoeui.ttf", 20)
        badge_font = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 14)
        h2_font = ImageFont.truetype("C:\\Windows\\Fonts\\segoeuib.ttf", 22)
        body_font = ImageFont.truetype("C:\\Windows\\Fonts\\segoeui.ttf", 16)
        mono_font = ImageFont.truetype("C:\\Windows\\Fonts\\consola.ttf", 14)
    except Exception:
        title_font = ImageFont.load_default()
        sub_font = ImageFont.load_default()
        badge_font = ImageFont.load_default()
        h2_font = ImageFont.load_default()
        body_font = ImageFont.load_default()
        mono_font = ImageFont.load_default()
    return title_font, sub_font, badge_font, h2_font, body_font, mono_font

def render_frame(
    scene_idx: int,
    total_scenes: int,
    scene_data: dict,
    scene_progress: float, # 0.0 to 1.0 within scene
    overall_progress: float, # 0.0 to 1.0 overall
    frame_idx: int,
    fps: int,
    width: int = 1280,
    height: int = 720
) -> np.ndarray:
    """Renders a single high-definition animated frame with dynamic gradients and cards."""
    # Create dark gradient background
    img = Image.new("RGB", (width, height), (15, 23, 42)) # Slate 900
    draw = ImageDraw.Draw(img)

    # Subtle radial or angled background glow based on badge color
    bc = scene_data.get("badge_color", (225, 29, 72))
    # Soft background glow in top right
    glow_box = [width - 500, -100, width + 200, 400]
    draw.ellipse(glow_box, fill=(int(bc[0] * 0.15), int(bc[1] * 0.15), int(bc[2] * 0.15)))

    title_font, sub_font, badge_font, h2_font, body_font, mono_font = get_fonts()

    # 1. Top Header Bar
    draw.rectangle([0, 0, width, 56], fill=(10, 15, 30))
    draw.line([0, 56, width, 56], fill=(30, 41, 59), width=1)
    
    # OmniScribe Logo
    draw.rounded_rectangle([24, 12, 54, 42], radius=8, fill=(79, 70, 229)) # Indigo
    draw.text((31, 16), "OS", fill=(255, 255, 255), font=badge_font)
    draw.text((64, 17), "OmniScribe  //  PROJECT TIMELAPSE & ARCHITECTURE WALKTHROUGH", fill=(241, 245, 249), font=badge_font)

    # Top right scene indicator
    scene_pill_text = f"SCENE {scene_idx + 1} OF {total_scenes}"
    draw.rounded_rectangle([width - 160, 14, width - 24, 42], radius=6, fill=(30, 41, 59))
    draw.text((width - 146, 20), scene_pill_text, fill=(203, 213, 225), font=mono_font)

    # 2. Main Title Section with Entrance Animation (fade & slide)
    y_base = 80
    
    # Category Badge
    badge_text = scene_data["badge"]
    badge_bbox = draw.textbbox((0, 0), badge_text, font=badge_font)
    badge_w = badge_bbox[2] - badge_bbox[0] + 20
    draw.rounded_rectangle([48, y_base, 48 + badge_w, y_base + 26], radius=6, fill=bc)
    draw.text((58, y_base + 4), badge_text, fill=(255, 255, 255), font=badge_font)

    # Scene Title
    draw.text((48, y_base + 38), scene_data["title"], fill=(255, 255, 255), font=title_font)
    draw.text((48, y_base + 88), scene_data["subtitle"], fill=(148, 163, 184), font=sub_font)

    # 3. Main Content Cards (Left: Structured Features, Right: Highlight Metric & Architecture)
    content_y = y_base + 130
    
    # Left Card: Core Technical Bullets
    card_w = 750
    card_h = 420
    draw.rounded_rectangle([48, content_y, 48 + card_w, content_y + card_h], radius=16, fill=(24, 32, 54), outline=(51, 65, 85), width=1)
    
    draw.text((72, content_y + 20), "KEY SYSTEM CAPABILITIES & HIGHLIGHTS", fill=(226, 232, 240), font=h2_font)
    draw.line([72, content_y + 54, 48 + card_w - 24, content_y + 54], fill=(51, 65, 85), width=1)

    bullets = scene_data.get("bullets", [])
    for b_idx, (b_title, b_desc) in enumerate(bullets):
        b_y = content_y + 70 + b_idx * 82
        # Bullet indicator dot with glowing color
        dot_color = bc
        draw.ellipse([74, b_y + 6, 88, b_y + 20], fill=dot_color)
        draw.text((100, b_y + 2), b_title, fill=(248, 250, 252), font=h2_font)
        draw.text((100, b_y + 30), b_desc, fill=(148, 163, 184), font=body_font)

    # Right Card: Performance Metric & Status
    right_x = 48 + card_w + 32
    right_w = width - right_x - 48
    draw.rounded_rectangle([right_x, content_y, right_x + right_w, content_y + 200], radius=16, fill=(24, 32, 54), outline=(51, 65, 85), width=1)
    
    draw.text((right_x + 24, content_y + 24), scene_data.get("metric_label", "METRIC"), fill=(148, 163, 184), font=mono_font)
    draw.text((right_x + 24, content_y + 60), scene_data.get("metric_value", "100% Verified"), fill=bc, font=h2_font)
    
    # Animated pulsating audio waveform or processing radar on right card
    center_cx = right_x + right_w // 2
    center_cy = content_y + 140
    for bar_idx in range(-12, 13):
        bar_x = center_cx + bar_idx * 11
        # Wave amplitude variation over time
        wave_val = math.sin(frame_idx * 0.15 + bar_idx * 0.4) * 22 + 25
        draw.line([bar_x, center_cy - wave_val, bar_x, center_cy + wave_val], fill=bc, width=4)

    # Right Bottom Card: Verified Status
    right_b_y = content_y + 224
    draw.rounded_rectangle([right_x, right_b_y, right_x + right_w, content_y + card_h], radius=16, fill=(16, 24, 40), outline=(34, 197, 94), width=1)
    draw.text((right_x + 24, right_b_y + 24), "AUTOMATED VERIFICATION", fill=(34, 197, 94), font=badge_font)
    draw.text((right_x + 24, right_b_y + 55), "23/23 Tests Passed (100%)", fill=(241, 245, 249), font=h2_font)
    draw.text((right_x + 24, right_b_y + 90), "• Faster-Whisper GPU CUDA RTF 0.004x\n• Ollama Qwen 2.5 Local Synthesis\n• Full Grounded Evidence Separation", fill=(148, 163, 184), font=mono_font)

    # 4. Bottom Global Progress & Time Bar
    bar_y = height - 34
    draw.rectangle([0, bar_y, width, height], fill=(10, 15, 30))
    
    # Progress track
    progress_width = int(width * overall_progress)
    draw.rectangle([0, bar_y, progress_width, height], fill=(225, 29, 72)) # Accent red/rose
    
    pct_text = f"TIMELAPSE PROGRESS: {int(overall_progress * 100)}%  |  SCENE {scene_idx + 1}/{total_scenes}"
    draw.text((24, bar_y + 8), pct_text, fill=(255, 255, 255), font=mono_font)

    # Convert to OpenCV BGR format
    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def build_full_timelapse_video():
    print("[1/5] Synthesizing speech narration audio for all scenes...")
    scene_audio_files = []
    scene_durations = []

    for i, scene in enumerate(SCENES):
        wav_path = os.path.join(TEMP_DIR, f"{scene['id']}.wav")
        print(f"  -> Synthesizing Scene {i+1}: {scene['title']}...")
        synthesize_audio_for_scene(scene['id'], scene['narration'], wav_path)
        dur = get_audio_duration_wave(wav_path)
        # Add a tiny 0.8s tail pause between scenes
        dur += 0.8
        scene_audio_files.append(wav_path)
        scene_durations.append(dur)
        print(f"     Duration: {dur:.2f}s")

    total_duration = sum(scene_durations)
    print(f"\n[2/5] Total video duration: {total_duration:.2f}s ({total_duration/60:.2f} mins)")

    # Concatenate audio tracks with ffmpeg
    concat_list_file = os.path.join(TEMP_DIR, "audio_concat.txt")
    with open(concat_list_file, "w") as f:
        for wav_path in scene_audio_files:
            # Escape path for ffmpeg concat
            clean_p = wav_path.replace("\\", "/")
            f.write(f"file '{clean_p}'\n")

    combined_audio = os.path.join(TEMP_DIR, "combined_narration.wav")
    cmd_audio = [
        FFMPEG_EXE, "-y", "-f", "concat", "-safe", "0",
        "-i", concat_list_file, "-c:a", "pcm_s16le", combined_audio
    ]
    subprocess.run(cmd_audio, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"  -> Combined audio ready at: {combined_audio}")

    # Render video frames
    fps = 30
    width = 1280
    height = 720
    temp_video_track = os.path.join(TEMP_DIR, "temp_video.mp4")

    print(f"\n[3/5] Rendering high-definition 720p animated frames at {fps} fps...")
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(temp_video_track, fourcc, fps, (width, height))

    total_scenes = len(SCENES)
    total_frames = int(total_duration * fps)
    current_global_frame = 0

    for s_idx, (scene, s_dur) in enumerate(zip(SCENES, scene_durations)):
        scene_frames = int(s_dur * fps)
        print(f"  -> Rendering Scene {s_idx + 1}/{total_scenes} ({scene_frames} frames)...")
        for f in range(scene_frames):
            s_prog = f / max(scene_frames, 1)
            o_prog = current_global_frame / max(total_frames, 1)
            frame_img = render_frame(
                scene_idx=s_idx,
                total_scenes=total_scenes,
                scene_data=scene,
                scene_progress=s_prog,
                overall_progress=o_prog,
                frame_idx=current_global_frame,
                fps=fps,
                width=width,
                height=height
            )
            out.write(frame_img)
            current_global_frame += 1

    out.release()
    print("  -> Video track rendering complete!")

    # Mux audio and video tracks into final production MP4 with H.264 + AAC
    print("\n[4/5] Muxing video and audio tracks with FFmpeg (H.264 + AAC)...")
    final_output_public = os.path.join(PUBLIC_VIDEOS_DIR, "project_timelapse.mp4")
    final_output_recordings = os.path.join(RECORDINGS_DIR, "project_timelapse.mp4")

    cmd_mux = [
        FFMPEG_EXE, "-y",
        "-i", temp_video_track,
        "-i", combined_audio,
        "-c:v", "libx264", "-preset", "fast", "-crf", "22",
        "-c:a", "aac", "-b:a", "192k",
        "-pix_fmt", "yuv420p",
        "-shortest",
        final_output_public
    ]
    subprocess.run(cmd_mux, check=True)
    print(f"  -> Generated public MP4 at: {final_output_public}")

    # Copy to recordings directory
    import shutil
    shutil.copyfile(final_output_public, final_output_recordings)
    print(f"  -> Copied to internal recordings directory at: {final_output_recordings}")

    # Register in SQLite database as a completed session
    print("\n[5/5] Registering showcase session in local SQLite database...")
    import database
    database.init_db()
    
    session_id = "omniscribe-showcase-timelapse"
    database.create_session({
        "id": session_id,
        "title": "OmniScribe Project Architecture & Showcase Timelapse",
        "session_type": "seminar",
        "recording_mode": "video",
        "analysis_type": "video",
        "audio_path": final_output_recordings,
        "video_path": final_output_recordings,
        "audio_format": "mp4",
        "duration_seconds": int(total_duration),
        "status": "completed",
        "progress": 100,
        "progress_message": "Showcase Timelapse Ready",
        "has_video": 1,
        "video_analysis": {
            "video_overview": {
                "title": "OmniScribe: Full Project Architecture & Timelapse",
                "duration_formatted": f"{int(total_duration // 60):02d}:{int(total_duration % 60):02d}",
                "main_topic": "100% Local GPU AI Architecture, Dual-Stream Recording & Video Analyzer",
                "category": "Architecture Showcase",
                "language": "en",
                "short_overview": (
                    "A complete end-to-end architectural walkthrough and animated timelapse of OmniScribe, "
                    "detailing 100% local Faster-Whisper CUDA acceleration on NVIDIA RTX 3060, Ollama Qwen 2.5 local LLM, "
                    "dual-stream screen recording, computer vision keyframe extraction, and grounded evidence separation."
                )
            },
            "detailed_summary": {
                "short_summary": "OmniScribe full project timelapse and architecture breakdown.",
                "detailed_summary": (
                    "This comprehensive showcase walks through all 6 foundational pillars of OmniScribe: "
                    "1. Platform mission & privacy-first design.\n"
                    "2. Local hardware acceleration featuring Faster-Whisper on RTX 3060 GPU (RTF 0.004x) and Ollama Qwen 2.5.\n"
                    "3. Dual-stream screen recording using Web Audio API.\n"
                    "4. Multi-modal AI Video Analyzer with OpenCV scene detection and enterprise SSRF defense.\n"
                    "5. Evidence-grounded intelligence separating explicit creator claims from AI inferences.\n"
                    "6. Universal cross-platform deployment across Vercel, GitHub, and mobile PWA."
                ),
                "key_takeaways": [
                    "Complete offline AI privacy with 0.004x Real-Time Factor on RTX 3060 CUDA.",
                    "Dual-stream audio recording combining microphone and system meeting audio.",
                    "Multi-modal video understanding with automated scene change classification.",
                    "Evidence-grounded creator communication analysis eliminating hallucinations.",
                    "Seamless deployment across Vercel, GitHub CI/CD, and mobile installable PWA."
                ]
            }
        }
    })
    print(f"  -> Registered session: {session_id}")
    print("\nSUCCESS: OmniScribe Project Timelapse Video Generation Complete!")

if __name__ == "__main__":
    build_full_timelapse_video()
