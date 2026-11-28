// Robust Audio Recorder with Web Audio API Visualizer and IndexedDB safety caching

class AudioRecorderService {
  constructor() {
    this.mediaRecorder = null;
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    this.chunks = [];
    this.chunkIndex = 0;
    this.onChunkRecorded = null;
    this.onWaveformData = null;
    this.animFrameId = null;
    this.startTime = null;
    this.pausedDuration = 0;
    this.pauseStartTime = null;
    this.db = null;
    this.initIndexedDB();
  }

  async initIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AudioRecordingsBackupDB', 1);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('chunks')) {
          db.createObjectStore('chunks', { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      request.onerror = (e) => {
        console.warn('IndexedDB failed to open:', e);
        resolve(null);
      };
    });
  }

  async saveChunkToDB(sessionId, chunkBlob, index) {
    if (!this.db) return;
    try {
      const tx = this.db.transaction('chunks', 'readwrite');
      const store = tx.objectStore('chunks');
      store.add({
        sessionId,
        index,
        timestamp: Date.now(),
        blob: chunkBlob
      });
    } catch (err) {
      console.warn('Failed saving chunk to IndexedDB', err);
    }
  }

  async clearSessionChunksFromDB(sessionId) {
    if (!this.db) return;
    try {
      const tx = this.db.transaction('chunks', 'readwrite');
      const store = tx.objectStore('chunks');
      // Cursor delete
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          if (cursor.value.sessionId === sessionId) {
            cursor.delete();
          }
          cursor.continue();
        }
      };
    } catch (e) {
      console.warn('Error clearing chunks from IndexedDB', e);
    }
  }

  async startRecording(sessionId, onChunkCallback = null) {
    this.chunks = [];
    this.chunkIndex = 0;
    this.onChunkRecorded = onChunkCallback;
    this.pausedDuration = 0;
    this.pauseStartTime = null;

    // Request high-quality audio stream
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 48000
      }
    });

    // Set up Web Audio API for frequency/waveform visualization
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioCtx();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.source.connect(this.analyser);

    // Pick best supported MIME type
    let mimeType = 'audio/webm;codecs=opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
        mimeType = 'audio/ogg';
      } else {
        mimeType = '';
      }
    }

    const options = mimeType ? { mimeType, audioBitsPerSecond: 128000 } : {};
    this.mediaRecorder = new MediaRecorder(this.stream, options);

    this.mediaRecorder.ondataavailable = async (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
        const currentIndex = this.chunkIndex++;
        // Backup to IndexedDB in background
        this.saveChunkToDB(sessionId, event.data, currentIndex);
        // Dispatch callback
        if (this.onChunkRecorded) {
          this.onChunkRecorded(currentIndex, event.data);
        }
      }
    };

    // Emit chunk every 4 seconds for safety during long recordings
    this.mediaRecorder.start(4000);
    this.startTime = Date.now();
  }

  pauseRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      this.pauseStartTime = Date.now();
    }
  }

  resumeRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      if (this.pauseStartTime) {
        this.pausedDuration += (Date.now() - this.pauseStartTime);
        this.pauseStartTime = null;
      }
    }
  }

  getRecordingDurationSeconds() {
    if (!this.startTime) return 0;
    const now = this.pauseStartTime || Date.now();
    const elapsed = now - this.startTime - this.pausedDuration;
    return Math.max(0, Math.floor(elapsed / 1000));
  }

  getWaveformData() {
    if (!this.analyser) return new Uint8Array(64);
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(dataArray);
    return dataArray;
  }

  async stopRecording() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve({ blob: null, duration: 0 });
        return;
      }

      const totalDuration = this.getRecordingDurationSeconds();

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder.mimeType || 'audio/webm';
        const finalBlob = new Blob(this.chunks, { type: mimeType });

        // Clean up audio stream & context
        if (this.stream) {
          this.stream.getTracks().forEach((track) => track.stop());
          this.stream = null;
        }
        if (this.audioContext) {
          this.audioContext.close();
          this.audioContext = null;
        }
        this.mediaRecorder = null;

        resolve({
          blob: finalBlob,
          duration: totalDuration,
          mimeType
        });
      };

      if (this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    });
  }
}

export const audioRecorder = new AudioRecorderService();
