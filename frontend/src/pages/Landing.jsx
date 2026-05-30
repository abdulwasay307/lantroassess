import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="landing-container">
      <div className="starfield"></div>
      <header className="landing-header">
        <div className="logo">
          <svg className="logo-icon-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)', marginRight: '8px' }}>
            <polyline points="16 18 22 12 16 6"></polyline>
            <polyline points="8 6 2 12 8 18"></polyline>
          </svg>
          <span className="logo-text">LATRO<span className="logo-accent">ASSESS</span></span>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/login?type=admin')}>
          Admin Portal
        </button>
      </header>

      <main className="landing-main">
        <div className="hero-section">
          <div className="hero-tag">NEXT-GEN HIRING ASSESSMENT</div>
          <h1 className="hero-title">
            Evaluate Intern Developers <br />
            <span className="gradient-text">With Real-World Code.</span>
          </h1>
          <p className="hero-subtitle">
            A production-ready technical screening platform featuring secure local sandboxed compilation, Monaco-style workspaces, and real-time anti-cheating guardrails.
          </p>

          <div className="cta-group">
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/login?type=candidate')}>
              Enter Candidate Portal
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: '4px' }}>
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>
          </div>
        </div>

        <div className="features-grid">
          <div className="feature-card glass-panel">
            <div className="feature-icon-container">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </div>
            <h3>Code Workspace</h3>
            <p>Monaco-powered compiler workspace supporting JS, Python, C++, and C with sample/hidden evaluations.</p>
          </div>

          <div className="feature-card glass-panel">
            <div className="feature-icon-container">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
            </div>
            <h3>Proctoring Shield</h3>
            <p>Tab-switch tracking, copy blocks, fullscreen requirements, and live webcam feed monitoring.</p>
          </div>

          <div className="feature-card glass-panel">
            <div className="feature-icon-container">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </div>
            <h3>Analytics Board</h3>
            <p>Track test completions, scores, and candidate action telemetry logs with exporting metrics.</p>
          </div>
        </div>
      </main>

      <footer className="landing-footer">
        <p>&copy; {new Date().getFullYear()} Lantrotech-Websites. All rights reserved.</p>
      </footer>
    </div>
  );
}
