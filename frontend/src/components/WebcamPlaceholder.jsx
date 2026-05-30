import React, { useEffect, useRef, useState } from 'react';
import './WebcamPlaceholder.css';
import { apiUrl } from '../utils/api';

const CHUNK_INTERVAL_MS = 5 * 60 * 1000; // Upload a clip every 5 minutes

export default function WebcamPlaceholder({ candidateToken }) {
  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const chunkTimerRef = useRef(null);
  const streamRef = useRef(null);

  const [permissionState, setPermissionState] = useState('prompt');
  const [error, setError] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null); // 'uploading' | 'ok' | 'error'

  // ─── Upload a Blob clip to backend ──────────────────────────────────────────
  async function uploadClip(blob, durationSeconds) {
    if (!blob || blob.size === 0) return;

    try {
      setUploadStatus('uploading');
      const formData = new FormData();
      formData.append('video', blob, 'clip.webm');
      formData.append('durationSeconds', String(durationSeconds));

      const res = await fetch(apiUrl('/api/candidate/upload-proctoring-video'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${candidateToken}` },
        body: formData,
      });

      if (!res.ok) throw new Error('Upload response not OK');
      setUploadStatus('ok');
    } catch (err) {
      console.error('Proctoring video upload failed:', err);
      setUploadStatus('error');
    }
  }

  // ─── Start a new MediaRecorder segment ──────────────────────────────────────
  function startNewSegment(stream) {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    chunksRef.current = [];
    const segmentStart = Date.now();

    const options = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? { mimeType: 'video/webm;codecs=vp9' }
      : MediaRecorder.isTypeSupported('video/webm')
      ? { mimeType: 'video/webm' }
      : {};

    const recorder = new MediaRecorder(stream, options);

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const durationSeconds = Math.round((Date.now() - segmentStart) / 1000);
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
      chunksRef.current = [];
      uploadClip(blob, durationSeconds);
    };

    recorder.start(1000); // Collect data every 1 s to avoid memory buildup
    mediaRecorderRef.current = recorder;
  }

  // ─── Setup camera + recording ────────────────────────────────────────────────
  useEffect(() => {
    let active = true;

    async function setupCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
          audio: true,
        });

        if (!active) {
          // Component unmounted while awaiting permission
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = mediaStream;
        setPermissionState('granted');

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }

        // Begin recording
        startNewSegment(mediaStream);

        // Rotate clip every CHUNK_INTERVAL_MS
        chunkTimerRef.current = setInterval(() => {
          startNewSegment(mediaStream);
        }, CHUNK_INTERVAL_MS);
      } catch (err) {
        console.warn('Webcam access denied or unavailable:', err);
        setError('Camera permission required/unavailable');
        setPermissionState('denied');
      }
    }

    setupCamera();

    // ─── Cleanup: stop recording & stream when component unmounts ────────────
    return () => {
      active = false;

      // Stop the interval timer
      if (chunkTimerRef.current) clearInterval(chunkTimerRef.current);

      // Stop recorder and trigger final upload
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }

      // Stop all camera/microphone tracks
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="webcam-card glass-panel">
      <div className="webcam-header">
        <div className="status-indicator">
          <span className={`blink-dot ${permissionState === 'granted' ? 'active' : ''}`}></span>
          <span className="status-text">
            {permissionState === 'granted' ? 'LIVE MONITOR' : 'MONITOR BLOCKED'}
          </span>
        </div>
        <div className="rec-badge">
          {permissionState === 'granted' && (
            <>
              <span className="rec-dot"></span>
              <span className="rec-text">REC</span>
              {uploadStatus === 'uploading' && <span className="upload-text">⇡</span>}
              {uploadStatus === 'ok' && <span className="upload-ok">✓</span>}
              {uploadStatus === 'error' && <span className="upload-err">!</span>}
            </>
          )}
        </div>
      </div>

      <div className="webcam-feed-container">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="webcam-video"
          style={{ display: permissionState === 'granted' ? 'block' : 'none' }}
        />
        {permissionState !== 'granted' && (
          <div className="webcam-fallback">
            <div className="fallback-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="36" height="36">
                <path d="M15 10l4.553-2.277A1 1 0 0121 8.645v6.71a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="3" y1="3" x2="21" y2="21" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="fallback-message">{error || 'Requesting camera stream...'}</div>
            <div className="fallback-sub">Enable camera access in browser settings.</div>
          </div>
        )}
      </div>
    </div>
  );
}
