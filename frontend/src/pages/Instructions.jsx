import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import './Instructions.css';
import { apiUrl } from '../utils/api';

export default function Instructions() {
  const navigate = useNavigate();
  const toast = useToast();

  const [test, setTest] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [consent, setConsent] = useState(false);

  // Diagnostic states
  const [cameraGranted, setCameraGranted] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Keep the stream alive so we can kill it before navigating
  const streamRef = useRef(null);

  // ─── Fetch test metadata ──────────────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('candidate_token');
    if (!token) {
      toast.error('Session expired, please login again.');
      navigate('/login?type=candidate');
      return;
    }

    async function fetchTestState() {
      try {
        const res = await fetch(apiUrl('/api/candidate/test-state'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Error loading test details');
        setTest(data.test);
        setCandidate(data.candidate);
      } catch (err) {
        toast.error(err.message);
        navigate('/login?type=candidate');
      } finally {
        setLoading(false);
      }
    }

    fetchTestState();
  }, [navigate, toast]);

  // ─── Track fullscreen changes ─────────────────────────────────────────────
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // ─── Release stream on page leave ────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // ─── Step 1: Request Camera ───────────────────────────────────────────────
  const requestCamera = async () => {
    try {
      // Stop any previous stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setCameraGranted(true);
      toast.success('Camera access granted and verified.');
    } catch (err) {
      toast.error('Camera access denied. Allow camera in your browser and try again.');
      setCameraGranted(false);
    }
  };

  // ─── Step 2: Request Microphone ───────────────────────────────────────────
  const requestMic = async () => {
    try {
      // Add audio track to existing stream OR acquire separately
      const audioStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
      // Immediately stop the audio-only test stream — permission is now cached by browser
      audioStream.getTracks().forEach((t) => t.stop());
      setMicGranted(true);
      toast.success('Microphone access granted and verified.');
    } catch (err) {
      toast.error('Microphone access denied. Allow microphone in your browser and try again.');
      setMicGranted(false);
    }
  };

  // ─── Step 3: Enter Fullscreen (only after camera + mic) ──────────────────
  const requestFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.mozRequestFullScreen) await el.mozRequestFullScreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      else if (el.msRequestFullscreen) await el.msRequestFullscreen();
      setIsFullscreen(true);
      toast.success('Fullscreen mode activated.');
    } catch (err) {
      toast.error('Failed to enter fullscreen. Please try again.');
    }
  };

  // ─── Start Test ────────────────────────────────────────────────────────────
  const handleStartTest = () => {
    if (!consent) {
      toast.warning('You must consent to the anti-cheating regulations before starting.');
      return;
    }
    if (isWebcamRequired && !cameraGranted) {
      toast.error('Please verify your camera before starting.');
      return;
    }
    if (isWebcamRequired && !micGranted) {
      toast.error('Please verify your microphone before starting.');
      return;
    }
    if (isFullscreenRequired && !document.fullscreenElement) {
      toast.error('You must enter fullscreen mode before starting the test.');
      return;
    }

    // Stop the preview stream — workspace WebcamPlaceholder will re-acquire it
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    toast.success('Test started! Good luck.');
    navigate('/workspace');
  };

  if (loading) {
    return (
      <div className="instructions-loading">
        <div className="loader"></div>
        <p>Loading assessment workspace...</p>
      </div>
    );
  }

  const isFullscreenRequired = test?.antiCheatingConfig?.fullscreenRequired;
  const isWebcamRequired = test?.antiCheatingConfig?.webcamPlaceholder;

  // Fullscreen button is only unlockable once both camera & mic are verified (if required)
  const mediaReady = !isWebcamRequired || (cameraGranted && micGranted);
  const fullscreenOk = !isFullscreenRequired || isFullscreen;
  const allChecksOk = (!isWebcamRequired || (cameraGranted && micGranted)) && fullscreenOk;

  return (
    <div className="instructions-container">
      <div className="instructions-card glass-panel">
        <div className="instructions-header">
          <div className="logo-small" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }}>
              <polyline points="16 18 22 12 16 6"></polyline>
              <polyline points="8 6 2 12 8 18"></polyline>
            </svg>
            <span style={{ fontWeight: 800, fontSize: '1rem', letterSpacing: '0.05em' }}>LATRO<span style={{ color: 'var(--primary)' }}>ASSESS</span></span>
          </div>
          <span className="badge badge-medium">Assessment Overview</span>
          <h1>{test?.title}</h1>
          <p className="test-meta">
            <span className="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <strong>Duration:</strong> {test?.duration} minutes
            </span>
            <span className="meta-separator">&bull;</span>
            <span className="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5v-15z"></path>
              </svg>
              <strong>Questions:</strong> {test?.problems?.length} tasks
            </span>
          </p>
        </div>

        <div className="instructions-body">
          <section className="instructions-section">
            <h3>Test Regulations &amp; Coding Sandbox</h3>
            <ul>
              <li>You can code in <strong>JavaScript</strong>, <strong>Python</strong>, <strong>C++</strong>, or <strong>C</strong>.</li>
              <li>You can <strong>Run Code</strong> as many times as you like to evaluate against sample inputs.</li>
              <li>Submit your code with <strong>Submit Solution</strong> to evaluate against the hidden grading tests and generate your score.</li>
              <li>The system records the highest-scoring submission per problem as your official score.</li>
            </ul>
          </section>

          <section className="instructions-section security-section">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }}>
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              Security &amp; Anti-Cheating Controls
            </h3>
            <p>To ensure fair evaluation, the following rules are enforced during the test:</p>
            <ul>
              {isFullscreenRequired && (
                <li>
                  <strong>Fullscreen Lock:</strong> The workspace must remain in fullscreen.
                  Exiting fullscreen triggers a warning. Exceeding the warning limit auto-submits your test.
                </li>
              )}
              {test?.antiCheatingConfig?.tabSwitchLimit > 0 && (
                <li>
                  <strong>Tab &amp; Blur Tracker:</strong> Leaving the test page or switching tabs logs a warning.
                  Limit for this assessment: <strong>{test?.antiCheatingConfig?.tabSwitchLimit}</strong>.
                </li>
              )}
              {test?.antiCheatingConfig?.preventCopyPaste && (
                <li>
                  <strong>No Copy/Paste:</strong> Copying from the problem statement or pasting external code is disabled.
                </li>
              )}
              {isWebcamRequired && (
                <li>
                  <strong>Webcam &amp; Audio Proctoring:</strong> Your camera and microphone will be active throughout the session.
                  Video clips are recorded and uploaded for review.
                </li>
              )}
            </ul>
          </section>

          {/* ── System Diagnostics ─────────────────────────────────────────── */}
          <section className="instructions-section system-check">
            <h3>System Diagnostics</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Complete all checks below <strong>before</strong> entering the locked exam workspace.
              Fullscreen is only available once your camera and microphone are verified.
            </p>

            <div className="diagnostic-list">

              {/* ── Camera ── */}
              {isWebcamRequired && (
                <div className="diagnostic-row">
                  <div className="diagnostic-label">
                    <span className={`status-dot ${cameraGranted ? 'status-ok' : 'status-err'}`}></span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}>
                      <path d="M15 10l4.553-2.277A1 1 0 0121 8.645v6.71a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Camera Access
                  </div>
                  <div className="diagnostic-status-text">
                    {cameraGranted ? <span className="check-ok">Verified</span> : <span className="check-pending">Not verified</span>}
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${cameraGranted ? 'btn-success' : 'btn-primary'}`}
                    onClick={requestCamera}
                    disabled={cameraGranted}
                  >
                    {cameraGranted ? 'Granted' : 'Verify Camera'}
                  </button>
                </div>
              )}

              {/* ── Microphone ── */}
              {isWebcamRequired && (
                <div className="diagnostic-row">
                  <div className="diagnostic-label">
                    <span className={`status-dot ${micGranted ? 'status-ok' : 'status-err'}`}></span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}>
                      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                      <line x1="12" y1="19" x2="12" y2="23"></line>
                      <line x1="8" y1="23" x2="16" y2="23"></line>
                    </svg>
                    Microphone Access
                    {!cameraGranted && <span className="step-hint"> — verify camera first</span>}
                  </div>
                  <div className="diagnostic-status-text">
                    {micGranted ? <span className="check-ok">Verified</span> : <span className="check-pending">Not verified</span>}
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${micGranted ? 'btn-success' : 'btn-primary'}`}
                    onClick={requestMic}
                    disabled={!cameraGranted || micGranted}
                    title={!cameraGranted ? 'Verify camera first' : ''}
                  >
                    {micGranted ? 'Granted' : 'Verify Mic'}
                  </button>
                </div>
              )}

              {/* ── Fullscreen ── */}
              {isFullscreenRequired && (
                <div className="diagnostic-row">
                  <div className="diagnostic-label">
                    <span className={`status-dot ${isFullscreen ? 'status-ok' : 'status-err'}`}></span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7 }}>
                      <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"></path>
                    </svg>
                    Fullscreen Mode
                    {!mediaReady && <span className="step-hint"> — verify camera &amp; mic first</span>}
                  </div>
                  <div className="diagnostic-status-text">
                    {isFullscreen ? <span className="check-ok">Active</span> : <span className="check-pending">Inactive</span>}
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${isFullscreen ? 'btn-success' : 'btn-primary'}`}
                    onClick={requestFullscreen}
                    disabled={!mediaReady || isFullscreen}
                    title={!mediaReady ? 'Verify camera and microphone first' : ''}
                  >
                    {isFullscreen ? 'Active' : 'Lock Fullscreen'}
                  </button>
                </div>
              )}
            </div>
          </section>

          <section className="consent-section">
            <label className="checkbox-container">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span className="checkmark"></span>
              <span className="checkbox-text">
                I agree to the terms, consent to webcam and audio capture (if required), and understand
                that code evaluations, tab switches, and warnings are logged and audited.
              </span>
            </label>
          </section>
        </div>

        <div className="instructions-footer">
          <button className="btn btn-secondary" onClick={() => navigate('/')}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!consent || !allChecksOk}
            onClick={handleStartTest}
            title={
              !consent
                ? 'Accept the terms first'
                : !allChecksOk
                ? 'Complete all system checks above'
                : ''
            }
          >
            Enter Coding Room
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: '6px' }}>
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
