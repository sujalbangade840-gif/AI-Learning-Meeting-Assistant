# Deployment & Production Operations Guide

This guide covers deployment procedures for local development, local GPU workstations, self-hosted Linux servers, and hybrid cloud production topologies.

---

## 1. System Requirements

### Hardware Requirements
- **CPU**: 4+ cores (x86_64 or ARM64)
- **RAM**: Minimum 8 GB (16 GB recommended for Whisper + LLM concurrency)
- **GPU (Optional but recommended)**: NVIDIA RTX 3050 or higher with CUDA 12.x for accelerated transcription.
- **Disk Space**: 10 GB free SSD storage for Whisper models, Ollama weights, and temporary video processing.

### Software Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- Ollama CLI (`ollama.exe` or `ollama` daemon)
- FFmpeg installed and available on system PATH

---

## 2. Local Workstation Setup (Full Offline Mode)

### Step 1: Install & Start Ollama
```bash
# Pull the production quantized model
ollama pull qwen2.5:1.5b

# Start the Ollama background daemon
ollama serve
```

### Step 2: Set Up Backend
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# Linux / macOS
source venv/bin/activate

pip install -r requirements.txt
cp ../.env.example .env
```
Edit `.env` to configure your settings:
```env
OLLAMA_BASE_URL=http://localhost:11434
WHISPER_DEVICE=cuda  # or 'cpu' if no NVIDIA GPU
ADMIN_SECRET_KEY=change-this-to-a-secure-random-secret
```

Start the backend:
```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### Step 3: Set Up Frontend
```bash
cd frontend
npm install
npm run build
npm run preview -- --port 5173 --host 0.0.0.0
```

---

## 3. Remote Access via Cloudflare Tunnel

To securely access your local GPU instance from mobile devices or external competition review networks without opening router firewall ports:

```bash
cloudflared tunnel --url http://127.0.0.1:8000
```
This generates a secure HTTPS URL (e.g., `https://your-tunnel-name.trycloudflare.com`) routing traffic directly to your local FastAPI instance with end-to-end TLS encryption.

---

## 4. Production Containerization (Docker Compose)

For cloud instances (AWS EC2, Hetzner, GCP), deploy using Docker:

```yaml
version: '3.8'

services:
  ollama:
    image: ollama/ollama:latest
    container_name: assistant-ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    restart: unless-stopped

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: assistant-backend
    ports:
      - "8000:8000"
    environment:
      - OLLAMA_BASE_URL=http://ollama:11434
      - WHISPER_DEVICE=cpu
    volumes:
      - storage_data:/app/storage
    depends_on:
      - ollama
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: assistant-frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  ollama_data:
  storage_data:
```

---

## 5. Production Health Monitoring

Check health status:
```bash
curl http://localhost:8000/api/health
```

Expected output:
```json
{"status":"healthy","whisper":true,"ollama":true,"database":true,"storage":{"recordings_exists":true,"pdfs_exists":true,"frames_exists":true}}
```
