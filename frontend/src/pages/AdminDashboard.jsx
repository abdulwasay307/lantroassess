import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import { useToast } from '../components/Toast';
import { apiUrl } from '../utils/api';
import './AdminDashboard.css';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const token = localStorage.getItem('admin_token');

  useEffect(() => {
    if (!token) {
      navigate('/login?type=admin');
      return;
    }

    async function fetchAnalytics() {
      try {
        const res = await fetch(apiUrl('/api/admin/analytics'), {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.message || 'Failed to retrieve metrics');
        
        setAnalytics(data);
      } catch (error) {
        toast.error(error.message);
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
    
    // Auto refresh every 20 seconds
    const interval = setInterval(fetchAnalytics, 20000);
    return () => clearInterval(interval);
  }, [token, navigate]);

  if (loading) {
    return (
      <div className="admin-loading-layout">
        <div className="loader"></div>
        <p>Loading analytics engine...</p>
      </div>
    );
  }

  const { summary, activeCandidates, recentActivity } = analytics || {
    summary: { totalTests: 0, totalProblems: 0, totalCandidates: 0, avgScore: 0 },
    activeCandidates: [],
    recentActivity: []
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />
      
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>Dashboard Overview</h1>
            <p className="admin-subtitle">Live analytics, candidate telemetry, and assessment logs.</p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/admin/monitoring?openCreate=true')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Configure New Test
          </button>
        </header>

        {/* Stats Grid */}
        <section className="stats-grid">
          <div className="stat-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="stat-icon-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'rgba(111, 76, 255, 0.1)', color: 'var(--primary)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5v-15z"></path>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Problem Library</span>
              <strong className="stat-value">{summary.totalProblems}</strong>
            </div>
          </div>

          <div className="stat-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="stat-icon-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--info)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Active Assessments</span>
              <strong className="stat-value">{summary.totalTests}</strong>
            </div>
          </div>

          <div className="stat-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="stat-icon-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Candidates Registered</span>
              <strong className="stat-value">{summary.totalCandidates}</strong>
            </div>
          </div>

          <div className="stat-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="stat-icon-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="7"></circle>
                <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Average Test Score</span>
              <strong className="stat-value">{summary.avgScore} pts</strong>
            </div>
          </div>
        </section>

        {/* Live Proctor Grid */}
        <div className="dashboard-grid">
          {/* Active candidates list */}
          <div className="dashboard-section glass-panel">
            <div className="section-header">
              <h3>Active Candidates ({activeCandidates.length})</h3>
              <span className="live-dot-container"><span className="live-dot"></span> LIVE</span>
            </div>
            
            <div className="section-content scrollable-panel">
              {activeCandidates.length === 0 ? (
                <div className="empty-panel-state">No candidates currently taking tests.</div>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Assessment</th>
                      <th>Warnings</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeCandidates.map((c) => (
                      <tr key={c._id}>
                        <td><strong>{c.email}</strong></td>
                        <td>{c.testId?.title || 'N/A'}</td>
                        <td>
                          <span className={`warn-pill ${c.warnings > 0 ? 'alert' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                              <line x1="12" y1="9" x2="12" y2="13"></line>
                              <line x1="12" y1="17" x2="12.01" y2="17"></line>
                            </svg>
                            {c.warnings}
                          </span>
                        </td>
                        <td>
                          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/admin/monitoring')}>
                            Monitor
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Combined activity feed */}
          <div className="dashboard-section glass-panel">
            <div className="section-header">
              <h3>Chronological Audit Feed</h3>
            </div>
            
            <div className="section-content scrollable-panel">
              {recentActivity.length === 0 ? (
                <div className="empty-panel-state">No recent activities or logs.</div>
              ) : (
                <div className="activity-timeline">
                  {recentActivity.map((act, index) => (
                    <div className={`activity-log-item log-${act.type}`} key={index}>
                      <div className="log-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {act.type === 'submission' ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--success)' }}>
                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                            <line x1="8" y1="21" x2="16" y2="21"></line>
                            <line x1="12" y1="17" x2="12" y2="21"></line>
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--danger)' }}>
                            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                            <line x1="12" y1="9" x2="12" y2="13"></line>
                            <line x1="12" y1="17" x2="12.01" y2="17"></line>
                          </svg>
                        )}
                      </div>
                      <div className="log-details">
                        <div className="log-title-row">
                          <span className="log-email"><strong>{act.email}</strong></span>
                          <span className="log-time">
                            {new Date(act.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="log-title">{act.title}</div>
                        <p className="log-desc">{act.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
