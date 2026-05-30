import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import { useToast } from '../components/Toast';
import './ResultsAnalytics.css';
import { apiUrl } from '../utils/api';

export default function ResultsAnalytics() {
  const navigate = useNavigate();
  const toast = useToast();
  
  const [candidates, setCandidates] = useState([]);
  const [tests, setTests] = useState([]);
  const [selectedTestId, setSelectedTestId] = useState('');
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('admin_token');

  const fetchData = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const testsRes = await fetch(apiUrl('/api/admin/tests'), { headers });
      const testsData = await testsRes.json();
      setTests(testsData);

      // Select first test if exists and we don't have selection
      let tId = selectedTestId;
      if (!tId && testsData.length > 0) {
        tId = testsData[0]._id;
        setSelectedTestId(tId);
      }

      if (tId) {
        const cRes = await fetch(apiUrl(`/api/admin/tests/${tId}/export`), { headers });
        const cData = await cRes.json();
        setCandidates(cData);
      }
    } catch (err) {
      toast.error('Failed to load analytical metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      navigate('/login?type=admin');
      return;
    }
    fetchData();
  }, [token, selectedTestId]);

  // Export CSV Helper
  const handleExportCSV = () => {
    if (candidates.length === 0) {
      toast.warning('No results to export.');
      return;
    }

    // Define CSV Headers
    const headers = ['Email', 'Status', 'Score', 'Warnings', 'Start Time', 'End Time'];
    
    // Map data
    const rows = candidates.map(c => [
      c.email,
      c.status,
      c.score,
      c.warnings,
      c.startTime ? new Date(c.startTime).toLocaleString() : 'N/A',
      c.endTime ? new Date(c.endTime).toLocaleString() : 'N/A'
    ]);

    // Build Content
    let csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', ` Lantrotech_Assessment_Results_Test_${selectedTestId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV report downloaded successfully!');
  };

  // Metrics calculators
  const completed = candidates.filter(c => c.status === 'completed');
  const disqualified = candidates.filter(c => c.status === 'disqualified');
  const testing = candidates.filter(c => c.status === 'testing');
  const invited = candidates.filter(c => c.status === 'invited');

  const totalScore = completed.reduce((acc, c) => acc + c.score, 0);
  const averageScore = completed.length > 0 ? Math.round(totalScore / completed.length) : 0;
  const passRate = completed.length > 0 
    ? Math.round((completed.filter(c => c.score >= 150).length / completed.length) * 100) 
    : 0;

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>Results & Metrics</h1>
            <p className="admin-subtitle">Analyze candidate score distributions, assessment progress, and export reports.</p>
          </div>
          <button className="btn btn-success" onClick={handleExportCSV} disabled={candidates.length === 0}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            Export CSV Report
          </button>
        </header>

        {/* Filters */}
        <section className="analytics-filter-section glass-panel">
          <div className="form-group" style={{ maxWidth: '360px' }}>
            <label>Filter Analytics by Assessment</label>
            <select value={selectedTestId} onChange={(e) => setSelectedTestId(e.target.value)}>
              {tests.map(t => <option key={t._id} value={t._id}>{t.title}</option>)}
            </select>
          </div>
        </section>

        {/* Charts & Metrics Rows */}
        {loading ? (
          <div className="loading-placeholder">Processing statistics...</div>
        ) : candidates.length === 0 ? (
          <div className="empty-state">No candidate results registered for this assessment test.</div>
        ) : (
          <div className="analytics-layout-grid">
            {/* Visual Gauges */}
            <div className="analytics-section-card glass-panel">
              <h3>Overall Scoring Indicators</h3>
              <div className="visual-gauges-container">
                <div className="gauge-item">
                  <div className="circular-progress" style={{ background: `conic-gradient(var(--primary) ${averageScore / 3}deg, var(--border-color) 0deg)` }}>
                    <div className="circular-value">{averageScore}</div>
                  </div>
                  <div className="gauge-label">Average Score (pts)</div>
                </div>

                <div className="gauge-item">
                  <div className="circular-progress" style={{ background: `conic-gradient(var(--success) ${passRate * 3.6}deg, var(--border-color) 0deg)` }}>
                    <div className="circular-value">{passRate}%</div>
                  </div>
                  <div className="gauge-label">Benchmark Pass Rate (≥150 pts)</div>
                </div>
              </div>
            </div>

            {/* Test Status Distribution */}
            <div className="analytics-section-card glass-panel">
              <h3>Status Distribution</h3>
              <div className="status-bars-container">
                <div className="bar-row">
                  <span className="bar-label">Completed Assessment ({completed.length})</span>
                  <div className="progress-track">
                    <div className="progress-fill fill-success" style={{ width: `${(completed.length / candidates.length) * 100}%` }}></div>
                  </div>
                </div>
                <div className="bar-row">
                  <span className="bar-label">Testing Active ({testing.length})</span>
                  <div className="progress-track">
                    <div className="progress-fill fill-warning" style={{ width: `${(testing.length / candidates.length) * 100}%` }}></div>
                  </div>
                </div>
                <div className="bar-row">
                  <span className="bar-label">Disqualified Violations ({disqualified.length})</span>
                  <div className="progress-track">
                    <div className="progress-fill fill-danger" style={{ width: `${(disqualified.length / candidates.length) * 100}%` }}></div>
                  </div>
                </div>
                <div className="bar-row">
                  <span className="bar-label">Invited/Pending ({invited.length})</span>
                  <div className="progress-track">
                    <div className="progress-fill fill-info" style={{ width: `${(invited.length / candidates.length) * 100}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Ranking Table */}
            <div className="analytics-section-card full-width glass-panel">
              <h3>Score Leaderboard</h3>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Candidate Email</th>
                    <th>Status</th>
                    <th>Warnings</th>
                    <th>Final Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c, index) => (
                    <tr key={c._id}>
                      <td><strong># {index + 1}</strong></td>
                      <td><strong>{c.email}</strong></td>
                      <td>
                        <span className={`badge status-${c.status}`}>{c.status}</span>
                      </td>
                      <td style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: c.warnings > 0 ? 'var(--danger)' : 'var(--text-secondary)' }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                        {c.warnings}
                      </td>
                      <td>
                        <strong className="leaderboard-score">{c.score} pts</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
