import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import './SubmissionResults.css';
import { apiUrl } from '../utils/api';

export default function SubmissionResults() {
  const navigate = useNavigate();
  const toast = useToast();
  const [score, setScore] = useState(0);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Attempt to leave fullscreen
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    const token = localStorage.getItem('candidate_token');
    const info = JSON.parse(localStorage.getItem('candidate_info') || '{}');
    setEmail(info.email || 'Candidate');

    if (!token) {
      setLoading(false);
      return;
    }

    async function fetchFinalResult() {
      try {
        // Use /final-score which works even after test is marked completed
        const res = await fetch(apiUrl('/api/candidate/final-score'), {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (res.ok) {
          setScore(data.score ?? 0);
          if (data.email) setEmail(data.email);
        }
      } catch (error) {
        console.warn('Could not retrieve final score:', error);
      } finally {
        setLoading(false);
        // Clear candidate session AFTER fetching score
        localStorage.removeItem('candidate_token');
        localStorage.removeItem('candidate_info');
      }
    }

    fetchFinalResult();
  }, []);

  return (
    <div className="results-container">
      <div className="results-background"></div>
      <div className="results-card glass-panel">
        <div className="results-icon-badge">✓</div>
        <h2>Assessment Completed</h2>
        <p className="results-lead">
          Thank you for completing the coding assessment. Your solutions have been submitted successfully.
        </p>

        <div className="results-summary-box">
          <div className="candidate-detail-row">
            <span>Candidate Email:</span>
            <strong>{email}</strong>
          </div>
          <div className="candidate-detail-row">
            <span>Status:</span>
            <span className="badge badge-easy">Submitted</span>
          </div>
          <div className="candidate-detail-row score-row">
            <span>Evaluated Score:</span>
            <strong className="score-highlight">
              {loading ? '...' : `${score} pts`}
            </strong>
          </div>
        </div>

        <div className="results-info-banner">
          ℹ️ The hiring managers have been notified of your completion. Detailed execution logs, code structure, and activity telemetry will be reviewed during our selection process.
        </div>

        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          Return to Homepage
        </button>
      </div>
    </div>
  );
}
