# Changelog

All notable changes to the **AI Learning & Meeting Assistant** project are documented in this file.

## [2.1.0] - 2026-11-30
### Added
- **Zero-Trust Security Layer**: Added real-time magic-byte verification for audio (WAV, MP3, OGG, FLAC, WebM) and video (MP4, MOV, MKV, WebM) uploads to block polyglot and extension-spoofing attacks.
- **In-Memory Rate Limiting**: Added sliding-window rate limiting (`security_guard.py`) to prevent GPU starvation and denial-of-service on heavy processing endpoints.
- **BOLA & IDOR Defenses**: Enforced strict `X-User-Id` ownership verification across all media, chunk, processing, and PDF endpoints.
- **Production Security Headers**: Added Content-Security-Policy (CSP), Strict-Transport-Security (HSTS), Permissions-Policy, X-Frame-Options, and X-Content-Type-Options.
- **Automated Security Verification**: Added `test_zero_trust_security.py` covering 11 automated security penetration tests (100% pass).

## [2.0.0] - 2026-11-29
### Added
- **Unified Multimodal Intelligence Engine**: Funneled all 6 input modes (live audio, screen recording, screen + mic, audio upload, video upload, public video URLs) through a single content understanding engine (`unified_engine.py`).
- **Synchronized Video Keyframe Extraction**: Integrated scene-transition keyframing with edge/text density heuristics and local OCR.
- **Multilingual Tone Calibration**: Specialized prompts for conversational Hindi (सरल बोलचाल की हिंदी), authentic Marathi (अस्सल मराठी), and natural Hinglish.
- **Unicode Master PDF Export**: Built dynamic ReportLab PDF compiler with native Devanagari font support (Nirmala UI).
- **Responsive Mobile Transcript Search**: Improved transcript filtering on mobile screen viewports.

## [1.5.0] - 2026-11-28
### Added
- **100% Local Offline AI Transition**: Replaced cloud API calls with Faster-Whisper on CUDA and local Ollama (`qwen2.5:1.5b`), eliminating API costs and external data transfer.
- **Crash Recovery**: Added startup scan to transition interrupted processing sessions cleanly.
- **Hardware Telemetry Probe**: Added system hardware inspection reporting GPU VRAM and CPU core allocations.

## [1.0.0] - 2026-11-20
### Initial Release
- Initial prototype for audio recording, speech-to-text, and summary generation.
