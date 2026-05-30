import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import AdminSidebar from '../components/AdminSidebar';
import { useToast } from '../components/Toast';
import './CandidateMonitoring.css';
import { apiUrl } from '../utils/api';

export default function CandidateMonitoring() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  // Data States
  const [tests, setTests] = useState([]);
  const [problems, setProblems] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal / Tab States
  const [activeTab, setActiveTab] = useState('candidates'); // 'candidates' or 'tests'
  const [showTestForm, setShowTestForm] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null); // Detail View
  const [selectedSubmission, setSelectedSubmission] = useState(null); // Code Diff View

  // Test Form Fields
  const [testTitle, setTestTitle] = useState('');
  const [testDuration, setTestDuration] = useState(60);
  const [selectedProblemIds, setSelectedProblemIds] = useState([]);
  const [fullscreenRequired, setFullscreenRequired] = useState(true);
  const [tabSwitchLimit, setTabSwitchLimit] = useState(3);
  const [preventCopyPaste, setPreventCopyPaste] = useState(true);
  const [webcamPlaceholder, setWebcamPlaceholder] = useState(false);

  // Invite Form Fields
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteTestId, setInviteTestId] = useState('');
  const [generatedInvite, setGeneratedInvite] = useState(null); // { token, url }

  const token = localStorage.getItem('admin_token');

  const fetchData = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const testsRes = await fetch(apiUrl('/api/admin/tests'), { headers });
      const testsData = await testsRes.json();
      setTests(testsData);

      const probsRes = await fetch(apiUrl('/api/admin/problems'), { headers });
      const probsData = await probsRes.json();
      setProblems(probsData);

      const candidatesRes = await fetch(apiUrl('/api/admin/candidates'), { headers });
      const candidatesData = await candidatesRes.json();
      setCandidates(candidatesData);
    } catch (err) {
      toast.error('Failed to sync proctor data');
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

    if (searchParams.get('openCreate') === 'true') {
      setActiveTab('tests');
      handleOpenTestForm();
    }
  }, [token, searchParams]);

  // Open candidate details drawer and sync submissions + violations
  const handleViewCandidate = async (candidate) => {
    setLoading(true);
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      const subRes = await fetch(apiUrl(`/api/admin/candidates/${candidate._id}/submissions`), { headers });
      const submissions = await subRes.json();

      // Merge current candidate telemetry detail
      setSelectedCandidate({
        ...candidate,
        submissions
      });
      setSelectedSubmission(null);
    } catch (error) {
      toast.error('Could not load candidate audit record');
    } finally {
      setLoading(false);
    }
  };

  const handleDisqualify = async (candId) => {
    if (!window.confirm('Are you sure you want to disqualify this candidate? This will instantly lock them out of the test.')) return;
    try {
      const res = await fetch(apiUrl(`/api/admin/candidates/${candId}/disqualify`), {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success('Candidate disqualified.');
        fetchData();
        // Refresh details drawer if open
        if (selectedCandidate?._id === candId) {
          const updated = await res.json();
          setSelectedCandidate(prev => ({ ...prev, status: 'disqualified', violationLogs: updated.candidate.violationLogs }));
        }
      }
    } catch (err) {
      toast.error('Operation failed');
    }
  };

  // Toggle problem selection in test form
  const handleProblemToggle = (probId) => {
    setSelectedProblemIds(prev => 
      prev.includes(probId) ? prev.filter(id => id !== probId) : [...prev, probId]
    );
  };

  const handleOpenTestForm = () => {
    setTestTitle('');
    setTestDuration(60);
    setSelectedProblemIds([]);
    setFullscreenRequired(true);
    setTabSwitchLimit(3);
    setPreventCopyPaste(true);
    setWebcamPlaceholder(false);
    setShowTestForm(true);
  };

  // Create Test Submit
  const handleCreateTestSubmit = async (e) => {
    e.preventDefault();
    if (selectedProblemIds.length === 0) {
      toast.warning('Please select at least one problem to include in this test.');
      return;
    }

    const testBody = {
      title: testTitle,
      duration: testDuration,
      problems: selectedProblemIds,
      antiCheatingConfig: {
        fullscreenRequired,
        tabSwitchLimit: Number(tabSwitchLimit),
        preventCopyPaste,
        webcamPlaceholder
      }
    };

    try {
      const res = await fetch(apiUrl('/api/admin/tests'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(testBody)
      });
      
      if (!res.ok) throw new Error();
      toast.success('Test configuration saved!');
      setShowTestForm(false);
      fetchData();
    } catch (error) {
      toast.error('Failed to configure test.');
    }
  };

  // Invite Candidate Submit
  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!inviteTestId) {
      toast.warning('Please select an assessment to assign.');
      return;
    }

    try {
      const res = await fetch(apiUrl('/api/admin/candidates/invite'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ email: inviteEmail, testId: inviteTestId })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Invitation failed');

      toast.success('Candidate invitation registered!');
      
      // Build invite url
      const inviteUrl = `${window.location.origin}/login?type=candidate&token=${data.token}&email=${encodeURIComponent(data.email)}`;
      setGeneratedInvite({
        token: data.token,
        url: inviteUrl
      });
      setInviteEmail('');
      fetchData();
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>Proctoring & Test Control</h1>
            <p className="admin-subtitle">Invite candidates, monitor logs, and analyze coding submissions.</p>
          </div>
          <div className="header-actions">
            <button className="btn btn-secondary" onClick={() => { setGeneratedInvite(null); setShowInviteForm(true); }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              Invite Candidate
            </button>
          </div>
        </header>

        {/* Tab Selection */}
        <div className="admin-tab-bar">
          <button className={`admin-tab-btn ${activeTab === 'candidates' ? 'active' : ''}`} onClick={() => setActiveTab('candidates')}>
            Invited Candidates
          </button>
          <button className={`admin-tab-btn ${activeTab === 'tests' ? 'active' : ''}`} onClick={() => setActiveTab('tests')}>
            Configured Tests
          </button>
        </div>

        {/* Invite Dialog Overlay */}
        {showInviteForm && (
          <div className="invite-overlay">
            <div className="invite-modal glass-panel">
              <div className="modal-header-row">
                <h3>Invite Candidate</h3>
                <button type="button" className="btn-icon" onClick={() => { setShowInviteForm(false); setGeneratedInvite(null); }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
              
              {!generatedInvite ? (
                <form onSubmit={handleInviteSubmit} className="invite-form">
                  <div className="form-group">
                    <label>Candidate Email Address</label>
                    <input type="email" required placeholder="intern@university.edu" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Assign Assessment Test</label>
                    <select required value={inviteTestId} onChange={(e) => setInviteTestId(e.target.value)}>
                      <option value="">-- Choose Assessment --</option>
                      {tests.map(t => <option key={t._id} value={t._id}>{t.title} ({t.duration}m)</option>)}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-block">Generate Access Token</button>
                </form>
              ) : (
                <div className="generated-invite-box">
                  <p className="success-tag">✓ Access Credentials Generated</p>
                  <div className="invite-data-field">
                    <span>Unique Token:</span>
                    <strong>{generatedInvite.token}</strong>
                  </div>
                  <div className="invite-data-field">
                    <span>Direct Login URL:</span>
                    <input type="text" readOnly value={generatedInvite.url} onClick={(e) => { e.target.select(); toast.info('Link copied to clipboard'); document.execCommand('copy'); }} />
                  </div>
                  <button type="button" className="btn btn-secondary btn-block" onClick={() => { setGeneratedInvite(null); setShowInviteForm(false); }}>Close</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CREATE TEST DIALOG FORM */}
        {showTestForm && (
          <form onSubmit={handleCreateTestSubmit} className="test-builder-form glass-panel">
            <h2>Configure Assessment Test</h2>
            
            <div className="form-row-2">
              <div className="form-group">
                <label>Test Title</label>
                <input type="text" required placeholder="e.g. Backend Node.js Intern Screening" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Duration (Minutes)</label>
                <input type="number" required min="5" value={testDuration} onChange={(e) => setTestDuration(Number(e.target.value))} />
              </div>
            </div>

            {/* Problem Select */}
            <div className="problems-picker-section">
              <h4>Select Library Questions to Include</h4>
              <div className="picker-grid">
                {problems.map(p => (
                  <label key={p._id} className={`picker-card ${selectedProblemIds.includes(p._id) ? 'selected' : ''}`}>
                    <input type="checkbox" checked={selectedProblemIds.includes(p._id)} onChange={() => handleProblemToggle(p._id)} />
                    <span className="picker-details">
                      <strong>{p.title}</strong>
                      <span className={`badge badge-${p.difficulty}`}>{p.difficulty}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Anti-Cheating Settings */}
            <div className="form-section-builder">
              <h4>Anti-Cheating Guardrails Config</h4>
              <div className="anti-cheating-flex-rows">
                <label className="checkbox-container">
                  <input type="checkbox" checked={fullscreenRequired} onChange={(e) => setFullscreenRequired(e.target.checked)} />
                  <span className="checkmark"></span>
                  <span className="checkbox-text">Require Fullscreen Mode (Warnings locked)</span>
                </label>

                <div className="form-group" style={{ maxWidth: '240px', marginTop: '10px' }}>
                  <label>Tab Switch/Window Blur Warning Limit</label>
                  <input type="number" min="1" value={tabSwitchLimit} onChange={(e) => setTabSwitchLimit(e.target.value)} />
                </div>

                <label className="checkbox-container">
                  <input type="checkbox" checked={preventCopyPaste} onChange={(e) => setPreventCopyPaste(e.target.checked)} />
                  <span className="checkmark"></span>
                  <span className="checkbox-text">Block Copy/Paste operations globally</span>
                </label>

                <label className="checkbox-container">
                  <input type="checkbox" checked={webcamPlaceholder} onChange={(e) => setWebcamPlaceholder(e.target.checked)} />
                  <span className="checkmark"></span>
                  <span className="checkbox-text">Activate Proctoring Webcam Feed Placeholder</span>
                </label>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowTestForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Test Configuration</button>
            </div>
          </form>
        )}

        {/* Main Content panels */}
        {!showTestForm && (
          <section className="proctoring-listing-section">
            {activeTab === 'candidates' ? (
              <div className="glass-panel content-panel">
                {candidates.length === 0 ? (
                  <div className="empty-state">No candidates registered. Click "Invite Candidate" to add one.</div>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Candidate Email</th>
                        <th>Assigned Test</th>
                        <th>Status</th>
                        <th>Warnings</th>
                        <th>Score</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {candidates.map((c) => (
                        <tr key={c._id}>
                          <td><strong>{c.email}</strong></td>
                          <td>{c.testId?.title || 'Deleted Test'}</td>
                          <td>
                            <span className={`badge status-${c.status}`}>
                              {c.status}
                            </span>
                          </td>
                          <td>
                            <span className={`warn-pill ${c.warnings > 0 ? 'alert' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                              {c.warnings}
                            </span>
                          </td>
                          <td><strong>{c.score} pts</strong></td>
                          <td className="actions-cell">
                            <button className="btn btn-secondary btn-sm" onClick={() => handleViewCandidate(c)}>Audit Detail</button>
                            {c.status !== 'disqualified' && c.status !== 'completed' && (
                              <button className="btn btn-danger btn-sm" onClick={() => handleDisqualify(c._id)}>Disqualify</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <div className="glass-panel content-panel">
                <div className="panel-actions-row">
                  <h3>Active Configured Tests</h3>
                  <button className="btn btn-primary btn-sm" onClick={handleOpenTestForm}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    Create Test
                  </button>
                </div>
                {tests.length === 0 ? (
                  <div className="empty-state">No tests configured yet.</div>
                ) : (
                  <div className="tests-card-grid">
                    {tests.map((t) => (
                      <div key={t._id} className="test-detail-card glass-panel">
                        {/* Card Header */}
                        <div className="test-card-header">
                          <div>
                            <h4 className="test-card-title">{t.title}</h4>
                            <div className="test-card-meta">
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                                {t.duration} min
                              </span>
                              <span>·</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                                {t.candidates?.length || 0} candidates
                              </span>
                              <span>·</span>
                              <span className={`badge ${t.active ? 'badge-easy' : 'badge-hard'}`}>
                                {t.active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                          </div>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={async () => {
                              if (!window.confirm(`Delete test "${t.title}"? This will also remove all associated candidates.`)) return;
                              try {
                                const res = await fetch(apiUrl(`/api/admin/tests/${t._id}`), {
                                  method: 'DELETE',
                                  headers: { 'Authorization': `Bearer ${token}` }
                                });
                                if (res.ok) { toast.success('Test deleted.'); fetchData(); }
                                else throw new Error();
                              } catch { toast.error('Delete failed.'); }
                            }}
                          >
                            Delete
                          </button>
                        </div>

                        {/* Problems included */}
                        <div className="test-card-section">
                          <div className="test-card-section-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                            Problems ({t.problems?.length || 0})
                          </div>
                          {t.problems?.length > 0 ? (
                            <div className="test-problems-list">
                              {t.problems.map((p, idx) => (
                                <div key={p._id || idx} className="test-problem-row">
                                  <span className="test-problem-index">{idx + 1}.</span>
                                  <span className="test-problem-name">{p.title || p}</span>
                                  {p.difficulty && (
                                    <span className={`badge badge-${p.difficulty}`}>{p.difficulty}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="test-no-problems">No problems assigned.</span>
                          )}
                        </div>

                        {/* Anti-cheating config */}
                        <div className="test-card-section">
                          <div className="test-card-section-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                            Anti-Cheating Config
                          </div>
                          <div className="test-ac-tags">
                            <span className={`ac-tag ${t.antiCheatingConfig?.fullscreenRequired ? 'ac-on' : 'ac-off'}`}>
                              {t.antiCheatingConfig?.fullscreenRequired ? '✓' : '✗'} Fullscreen Required
                            </span>
                            <span className={`ac-tag ${t.antiCheatingConfig?.preventCopyPaste ? 'ac-on' : 'ac-off'}`}>
                              {t.antiCheatingConfig?.preventCopyPaste ? '✓' : '✗'} Copy/Paste Blocked
                            </span>
                            <span className="ac-tag ac-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                              Tab Switch Limit: {t.antiCheatingConfig?.tabSwitchLimit || 3}
                            </span>
                            <span className={`ac-tag ${t.antiCheatingConfig?.webcamPlaceholder ? 'ac-on' : 'ac-off'}`}>
                              {t.antiCheatingConfig?.webcamPlaceholder ? '✓' : '✗'} Webcam Feed
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            )}
          </section>
        )}

        {/* CANDIDATE DETAIL DRAWER overlay */}
        {selectedCandidate && (
          <div className="drawer-overlay" onClick={() => { setSelectedCandidate(null); setSelectedSubmission(null); }}>
            <div className="drawer-panel glass-panel" onClick={(e) => e.stopPropagation()}>
              <div className="drawer-header">
                <h2>Candidate Proctor Report</h2>
                <button className="btn-icon" onClick={() => { setSelectedCandidate(null); setSelectedSubmission(null); }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>

              <div className="drawer-body scrollable-panel">
                {/* Candidate Overview */}
                <div className="drawer-section overview-box">
                  <div className="ov-row"><span>Email:</span> <strong>{selectedCandidate.email}</strong></div>
                  <div className="ov-row"><span>Test Status:</span> <span className={`badge status-${selectedCandidate.status}`}>{selectedCandidate.status}</span></div>
                  <div className="ov-row">
                    <span>Cheating Warnings:</span>
                    <strong className={selectedCandidate.warnings > 0 ? 'text-danger' : ''} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: selectedCandidate.warnings > 0 ? 'var(--danger)' : 'currentColor' }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                      {selectedCandidate.warnings}
                    </strong>
                  </div>
                  <div className="ov-row"><span>Total Score:</span> <strong>{selectedCandidate.score} pts</strong></div>
                </div>

                {/* Submissions List */}
                <div className="drawer-section">
                  <h3>Submissions History</h3>
                  {selectedCandidate.submissions?.length === 0 ? (
                    <div className="empty-state">No code submissions evaluated.</div>
                  ) : (
                    <div className="submissions-vertical-list">
                      {selectedCandidate.submissions?.map((sub) => (
                        <div key={sub._id} className={`sub-item-card glass-panel ${selectedSubmission?._id === sub._id ? 'active' : ''}`} onClick={() => setSelectedSubmission(sub)}>
                          <div className="sub-row">
                            <strong>{sub.problemId?.title}</strong>
                            <span className={`history-verdict verdict-${sub.verdict.toLowerCase().replace(' ', '-')}`}>{sub.verdict}</span>
                          </div>
                          <div className="sub-row sub-metrics">
                            <span>Score: {sub.score} pts &bull; Language: {sub.language}</span>
                            <span>{new Date(sub.submittedAt).toLocaleTimeString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Telemetry Log */}
                <div className="drawer-section">
                  <h3>Proctor Telemetry Logs</h3>
                  {selectedCandidate.violationLogs?.length === 0 ? (
                    <div className="empty-state text-success">No telemetry alerts. Candidate remained within sandbox.</div>
                  ) : (
                    <div className="violations-timeline">
                      {selectedCandidate.violationLogs?.map((v, i) => (
                        <div key={i} className="violation-timeline-card">
                          <div className="v-meta">
                            <span className="v-time">{new Date(v.timestamp).toLocaleString()}</span>
                            <span className="v-type-badge">{v.type}</span>
                          </div>
                          <p className="v-desc">{v.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Proctoring Recordings */}
                <div className="drawer-section">
                  <h3>Proctoring Recordings</h3>
                  {!selectedCandidate.proctoringVideos || selectedCandidate.proctoringVideos.length === 0 ? (
                    <div className="empty-state">No recordings available for this candidate.</div>
                  ) : (
                    <div className="proctoring-videos-grid">
                      {selectedCandidate.proctoringVideos.map((vid, i) => (
                        <div key={i} className="proctoring-video-card">
                          <div className="proctoring-video-meta">
                            <span>Clip {i + 1}</span>
                            <span>{new Date(vid.uploadedAt).toLocaleTimeString()}</span>
                            {vid.durationSeconds > 0 && <span>{Math.round(vid.durationSeconds / 60)}m {vid.durationSeconds % 60}s</span>}
                          </div>
                          <video
                            src={vid.url}
                            controls
                            className="proctoring-video-player"
                            preload="metadata"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}


        {/* CODE DIFF VIEWER MODAL OVERLAY */}
        {selectedSubmission && (
          <div className="diff-viewer-overlay" onClick={() => setSelectedSubmission(null)}>
            <div className="diff-viewer-modal glass-panel" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <div>
                  <h3>Submitted Code View</h3>
                  <p className="diff-meta">{selectedSubmission.problemId?.title} &bull; {selectedSubmission.language} &bull; {selectedSubmission.verdict} ({selectedSubmission.score} pts)</p>
                </div>
                <button className="btn-icon" onClick={() => setSelectedSubmission(null)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>

              <div className="diff-viewer-grid">
                <div className="diff-editor-column">
                  <div className="editor-title">Candidate Submitted Source</div>
                  <div className="read-only-editor">
                    <Editor
                      height="100%"
                      theme="vs-dark"
                      language={selectedSubmission.language === 'javascript' ? 'javascript' : 'python'}
                      value={selectedSubmission.code}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        fontSize: 12,
                        fontFamily: 'Fira Code, monospace',
                        automaticLayout: true
                      }}
                    />
                  </div>
                </div>

                <div className="diff-results-column scrollable-panel">
                  <div className="editor-title">Test Cases Output Logs</div>
                  <div className="diff-testcases-list">
                    {selectedSubmission.testCasesResults?.map((tc, idx) => (
                      <div key={idx} className={`result-case-box ${tc.passed ? 'passed' : 'failed'}`}>
                        <div className="case-title">
                          <span>Case {idx + 1} {tc.input === '[Hidden]' ? '(Hidden Test)' : ''}</span>
                          <span className={`case-badge ${tc.passed ? 'pass' : 'fail'}`}>{tc.passed ? 'Passed' : 'Failed'}</span>
                        </div>
                        <div className="case-io">
                          <div><strong>Input:</strong> <code>{tc.input}</code></div>
                          <div><strong>Expected:</strong> <code>{tc.expectedOutput}</code></div>
                          <div><strong>Actual:</strong> <code>{tc.actualOutput || 'N/A'}</code></div>
                          {tc.error && (
                            <div className="case-error">
                              <strong>Error:</strong> <pre>{tc.error}</pre>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
