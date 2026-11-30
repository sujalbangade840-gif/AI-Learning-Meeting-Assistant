// Screen Recorder with Audio Mixer (Screen Audio + Microphone Audio)
// Supports DisplayMedia, AudioContext mixing, MediaRecorder chunking, and IndexedDB backup

class ScreenRecorderService {
  constructor() {
    this.mediaRecorder = null;
    this.screenStream = null;
    this.micStream = null;
    this.audioContext = null;
    this.mixedDestination = null;
    this.combinedStream = null;
    this.chunks = [];
    this.chunkIndex = 0;
    this.startTime = null;
    this.pausedDuration = 0;
    this.pauseStartTime = null;
    this.onChunkRecorded = null;
    this.onUserStopSharing = null;
    this.db = null;
    this.initIndexedDB();
  }

  async initIndexedDB() {
    return new Promise((resolve) => {
      const request = indexedDB.open('ScreenRecordingsBackupDB', 1);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('screen_chunks')) {
          db.createObjectStore('screen_chunks', { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      request.onerror = (e) => {
        console.warn('Screen IndexedDB failed to open:', e);
        resolve(null);
      };
    });
  }

  async saveChunkToDB(sessionId, chunkBlob, index) {
    if (!this.db) return;
    try {
      const tx = this.db.transaction('screen_chunks', 'readwrite');
      const store = tx.objectStore('screen_chunks');
      store.add({
        sessionId,
        index,
        timestamp: Date.now(),
        blob: chunkBlob
      });
    } catch (err) {
      console.warn('Failed saving screen chunk to IndexedDB', err);
    }
  }

  async startScreenRecording({
    sessionId,
    includeMic = true,
    includeSystemAudio = true,
    onChunkCallback = null,
    onStopSharingCallback = null
  }) {
    this.chunks = [];
    this.chunkIndex = 0;
    this.onChunkRecorded = onChunkCallback;
    this.onUserStopSharing = onStopSharingCallback;
    this.pausedDuration = 0;
    this.pauseStartTime = null;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error('Screen capture is not supported on mobile devices or this browser. Mobile operating systems (Android/iOS) restrict live browser screen capture. Please use a desktop browser (PC/Mac/Laptop) or record with your phone screen recorder and upload the video file in the Video Analyzer tab.');
    }

    // 1. Request Display Media (Screen / Window / Tab)
    try {
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
          displaySurface: 'monitor'
        },
        audio: includeSystemAudio ? {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        } : false
      });
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
        return { cancelled: true, error: 'Screen selection was cancelled by the user.' };
      }
      throw new Error(`Screen capture failed: ${err.message}`);
    }

    // 2. Request Microphone Stream if requested
    let micTrack = null;
    if (includeMic) {
      try {
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        micTrack = this.micStream.getAudioTracks()[0] || null;
      } catch (err) {
        console.warn('Microphone permission denied or unavailable:', err);
      }
    }

    // 3. Audio Mixing via AudioContext
    const screenAudioTracks = this.screenStream.getAudioTracks();
    const hasScreenAudio = screenAudioTracks.length > 0;
    const hasMicAudio = !!micTrack;

    const tracks = [...this.screenStream.getVideoTracks()];

    if (hasScreenAudio || hasMicAudio) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioCtx();
      this.mixedDestination = this.audioContext.createMediaStreamDestination();

      if (hasScreenAudio) {
        try {
          const screenSource = this.audioContext.createMediaStreamSource(
            new MediaStream([screenAudioTracks[0]])
          );
          screenSource.connect(this.mixedDestination);
        } catch (e) {
          console.warn('Failed to route screen audio:', e);
        }
      }

      if (hasMicAudio) {
        try {
          const micSource = this.audioContext.createMediaStreamSource(
            new MediaStream([micTrack])
          );
          micSource.connect(this.mixedDestination);
        } catch (e) {
          console.warn('Failed to route microphone audio:', e);
        }
      }

      const mixedAudioTracks = this.mixedDestination.stream.getAudioTracks();
      if (mixedAudioTracks.length > 0) {
        tracks.push(mixedAudioTracks[0]);
      }
    }

    this.combinedStream = new MediaStream(tracks);

    // 4. Handle native browser "Stop Sharing" button
    const videoTrack = this.screenStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        if (this.onUserStopSharing) {
          this.onUserStopSharing();
        }
      };
    }

    // 5. Pick optimal video/audio MIME type
    let mimeType = 'video/webm;codecs=vp8,opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
        mimeType = 'video/webm;codecs=vp9,opus';
      } else if (MediaRecorder.isTypeSupported('video/webm')) {
        mimeType = 'video/webm';
      } else if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
      } else {
        mimeType = '';
      }
    }

    const recorderOptions = mimeType ? { mimeType, videoBitsPerSecond: 2500000, audioBitsPerSecond: 128000 } : {};
    this.mediaRecorder = new MediaRecorder(this.combinedStream, recorderOptions);

    this.mediaRecorder.ondataavailable = async (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
        const currentIndex = this.chunkIndex++;
        this.saveChunkToDB(sessionId, event.data, currentIndex);
        if (this.onChunkRecorded) {
          this.onChunkRecorded(currentIndex, event.data);
        }
      }
    };

    // Emit chunk every 3 seconds for continuous streaming safety
    this.mediaRecorder.start(3000);
    this.startTime = Date.now();

    return {
      success: true,
      hasVideo: true,
      hasScreenAudio,
      hasMicAudio,
      stream: this.combinedStream,
      mimeType
    };
  }

  getLiveStream() {
    return this.combinedStream || this.screenStream;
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

  async stopRecording() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve({ blob: null, duration: 0 });
        return;
      }

      const totalDuration = this.getRecordingDurationSeconds();

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder.mimeType || 'video/webm';
        const finalBlob = new Blob(this.chunks, { type: mimeType });

        // Clean up all tracks
        if (this.screenStream) {
          this.screenStream.getTracks().forEach((t) => t.stop());
          this.screenStream = null;
        }
        if (this.micStream) {
          this.micStream.getTracks().forEach((t) => t.stop());
          this.micStream = null;
        }
        if (this.audioContext) {
          this.audioContext.close();
          this.audioContext = null;
        }
        this.combinedStream = null;
        this.mediaRecorder = null;

        resolve({
          blob: finalBlob,
          duration: totalDuration,
          mimeType,
          size: finalBlob.size
        });
      };

      if (this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    });
  }
}

export const screenRecorder = new ScreenRecorderService();
