import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import SplitPane from '../components/SplitPane';
import WebcamPlaceholder from '../components/WebcamPlaceholder';
import { useToast } from '../components/Toast';
import './CodingWorkspace.css';
import { apiUrl } from '../utils/api';

// Fetch wrapper with a configurable timeout (default 90 seconds for code execution)
const fetchWithTimeout = (url, options = {}, timeoutMs = 90000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal })
    .then(res => { clearTimeout(timer); return res; })
    .catch(err => {
      clearTimeout(timer);
      if (err.name === 'AbortError') throw new Error('Request timed out. The server is busy — please try again.');
      throw err;
    });
};

export default function CodingWorkspace() {
  const navigate = useNavigate();
  const toast = useToast();

  // Test State
  const [testTitle, setTestTitle] = useState('');
  const [problems, setProblems] = useState([]);
  const [activeProblem, setActiveProblem] = useState(null);
  const [activeProblemDetail, setActiveProblemDetail] = useState(null);
  const [draftCode, setDraftCode] = useState({}); // { [problemId]: { language: 'javascript', code: '' } }
  
  // Timer & Warnings
  const [remainingTime, setRemainingTime] = useState(0);
  const [warnings, setWarnings] = useState(0);
  const [warningLimit, setWarningLimit] = useState(3);
  const [antiCheating, setAntiCheating] = useState({});
  const [showWarningModal, setShowWarningModal] = useState(false);

  // Editor Workspace State
  const [editorLanguage, setEditorLanguage] = useState('javascript');
  const [editorCode, setEditorCode] = useState('');
  const [leftTab, setLeftTab] = useState('description'); // 'description' or 'submissions'
  const [consoleTab, setConsoleTab] = useState('testcase'); // 'testcase' or 'result'
  const [previousSubmissions, setPreviousSubmissions] = useState([]);
  const [submissionMap, setSubmissionMap] = useState({}); // { [problemId]: { passedTestCases, totalTestCases, score, verdict } }

  // Terminal & Execution States
  const [customInput, setCustomInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState(null); // { allPassed, results: [] }

  // Refs for tracking changes
  const saveTimeoutRef = useRef(null);
  const candidateInfo = useRef(JSON.parse(localStorage.getItem('candidate_info') || '{}'));
  const token = localStorage.getItem('candidate_token');

  // Verify Auth
  useEffect(() => {
    if (!token) {
      navigate('/login?type=candidate');
    }
  }, [token, navigate]);

  // Load Test State & Problems
  useEffect(() => {
    async function loadTest() {
      try {
        const res = await fetch(apiUrl('/api/candidate/test-state'), {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.message || 'Failed to sync test');

        setTestTitle(data.test.title);
        setProblems(data.test.problems);
        setAntiCheating(data.test.antiCheatingConfig);
        setWarningLimit(data.test.antiCheatingConfig.tabSwitchLimit || 3);
        setWarnings(data.candidate.warnings);
        setRemainingTime(data.candidate.remainingSeconds);

        // Load drafts
        const savedDrafts = {};
        data.candidate.draftCode.forEach(draft => {
          savedDrafts[draft.problemId] = {
            language: draft.language,
            code: draft.code
          };
        });
        setDraftCode(savedDrafts);

        // Load submission map from backend
        if (data.submissionMap) {
          setSubmissionMap(data.submissionMap);
        }

        // Select first problem as default
        if (data.test.problems.length > 0) {
          selectProblem(data.test.problems[0]._id, data.test.problems[0], savedDrafts);
        }
      } catch (err) {
        toast.error(err.message);
        navigate('/login?type=candidate');
      }
    }
    loadTest();
  }, [token]);

  // Timer Tick
  useEffect(() => {
    if (remainingTime <= 0) return;

    const timer = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmitTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingTime]);

  // Anti-Cheating: Fullscreen & Tab Monitor listeners
  useEffect(() => {
    if (!token || !antiCheating.fullscreenRequired) return;

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setShowWarningModal(true);
        triggerViolation('fullscreen_exit', 'Candidate exited fullscreen mode.');
      }
    };

    const handleWindowBlur = () => {
      triggerViolation('window_blur', 'Candidate navigated away from the assessment workspace window.');
    };

    // Block PrintScreen, Ctrl+P (Print), and Ctrl+S (Save Page)
    const handleKeyDown = (e) => {
      // 1. PrintScreen key (standard printscreen keyboard key)
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        triggerViolation('screenshot_attempt', 'Attempted PrintScreen (screenshot) keyboard action.');
        toast.warning('Taking screenshots is strictly prohibited!');
        return;
      }

      // 2. Ctrl+P or Cmd+P (Print capture)
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        triggerViolation('print_attempt', 'Attempted page print operation (Ctrl+P / Cmd+P).');
        toast.warning('Printing the test page is disabled during the assessment.');
        return;
      }

      // 3. Ctrl+S or Cmd+S (Save page locally)
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        triggerViolation('save_attempt', 'Attempted page save operation (Ctrl+S / Cmd+S).');
        toast.warning('Saving the assessment page is disabled.');
        return;
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('keydown', handleKeyDown);

    // Block copy / paste globally
    const blockClipboard = (e) => {
      if (antiCheating.preventCopyPaste) {
        e.preventDefault();
        toast.warning('Copying and pasting is disabled for security reasons.');
        triggerViolation('copy_paste_attempt', 'Attempted copy/paste/cut action.');
      }
    };

    document.addEventListener('copy', blockClipboard);
    document.addEventListener('cut', blockClipboard);
    document.addEventListener('paste', blockClipboard);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('copy', blockClipboard);
      document.removeEventListener('cut', blockClipboard);
      document.removeEventListener('paste', blockClipboard);
    };
  }, [token, antiCheating]);

  // Trigger violation log in backend
  const triggerViolation = async (type, description) => {
    try {
      const res = await fetch(apiUrl('/api/candidate/log-violation'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ type, description }),
      });
      const data = await res.json();

      setWarnings(data.warnings);

      if (data.status === 'completed') {
        toast.error('Test auto-submitted due to excessive policy violations!');
        navigate('/results');
      } else {
        toast.warning(`Security Violation detected! Warnings: ${data.warnings}/${warningLimit}`);
      }
    } catch (error) {
      console.error('Failed to log violation:', error);
    }
  };

  const handleForceFullscreen = async () => {
    try {
      const element = document.documentElement;
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      }
      setShowWarningModal(false);
      toast.success('Fullscreen restored.');
    } catch (err) {
      toast.error('Could not restore fullscreen. Please retry.');
    }
  };

  const selectProblem = async (problemId, problemSummary, draftsCache = draftCode) => {
    try {
      setActiveProblem(problemSummary);
      setExecResult(null);

      const res = await fetch(apiUrl(`/api/candidate/problems/${problemId}`), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      setActiveProblemDetail(data);

      // Load draft or default code
      const draft = draftsCache[problemId];
      if (draft) {
        setEditorLanguage(draft.language);
        setEditorCode(draft.code);
      } else {
        // Fallback to JS starter code
        const jsStarter = data.starterCode.find(sc => sc.language === 'javascript');
        setEditorLanguage('javascript');
        setEditorCode(jsStarter ? jsStarter.code : '');
      }

      // Fetch submission history
      fetchHistory(problemId);
    } catch (err) {
      toast.error('Failed to load problem details.');
    }
  };

  const fetchHistory = async (problemId) => {
    try {
      const res = await fetch(apiUrl(`/api/candidate/my-submissions?problemId=${problemId}`), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        setPreviousSubmissions(list);
      }
    } catch (error) {
      console.error('History fetch failed:', error);
    }
  };

  // Language Change handler
  const handleLanguageChange = (lang) => {
    setEditorLanguage(lang);
    
    // Check if we have draft for this language
    const currentDraft = draftCode[activeProblem._id];
    if (currentDraft && currentDraft.language === lang) {
      setEditorCode(currentDraft.code);
    } else {
      // Find template
      const starter = activeProblemDetail?.starterCode.find(sc => sc.language === lang);
      setEditorCode(starter ? starter.code : '');
    }
  };

  // Debounced Autosave Trigger
  const handleEditorChange = (value) => {
    setEditorCode(value);

    // Save to local cache state
    setDraftCode(prev => ({
      ...prev,
      [activeProblem._id]: { language: editorLanguage, code: value }
    }));

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await fetch(apiUrl('/api/candidate/autosave'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            problemId: activeProblem._id,
            language: editorLanguage,
            code: value
          })
        });
      } catch (err) {
        console.warn('Autosave sync failed');
      }
    }, 1500);
  };

  // Reset Code
  const handleResetCode = () => {
    if (window.confirm('Are you sure you want to reset your editor to the original template?')) {
      const template = activeProblemDetail?.starterCode.find(sc => sc.language === editorLanguage);
      if (template) {
        handleEditorChange(template.code);
        toast.info('Editor reset completed.');
      }
    }
  };

  // Run Code
  const handleRunCode = async () => {
    setExecuting(true);
    setConsoleTab('result');
    setExecResult(null);

    const runBody = {
      problemId: activeProblem._id,
      language: editorLanguage,
      code: editorCode
    };

    // If using custom inputs, we send custom runner commands (for the sake of this platform, we support verifying on the visible samples)
    try {
      const res = await fetchWithTimeout(apiUrl('/api/candidate/run'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(runBody)
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.message || 'Run failed');

      setExecResult({
        type: 'run',
        allPassed: data.allPassed,
        results: data.results
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExecuting(false);
    }
  };

  // Submit Solution
  const handleSubmitSolution = async () => {
    if (!window.confirm('Do you want to submit your solution for hidden grading cases?')) return;
    
    setExecuting(true);
    setConsoleTab('result');
    setExecResult(null);

    const submitBody = {
      problemId: activeProblem._id,
      language: editorLanguage,
      code: editorCode
    };

    try {
      const res = await fetchWithTimeout(apiUrl('/api/candidate/submit'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(submitBody)
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.message || 'Submission failed');

      setExecResult({
        type: 'submit',
        verdict: data.verdict,
        passedTestCases: data.passedTestCases,
        totalTestCases: data.totalTestCases,
        executionTime: data.executionTime,
        score: data.score,
        results: data.testCasesResults
      });

      // Update sidebar submission map for this problem
      setSubmissionMap(prev => ({
        ...prev,
        [activeProblem._id]: {
          passedTestCases: data.passedTestCases,
          totalTestCases: data.totalTestCases,
          score: data.score,
          verdict: data.verdict,
        }
      }));

      if (data.verdict === 'Accepted') {
        toast.success(`Accepted! Problem score: ${data.score} points.`);
      } else {
        toast.warning(`Verdict: ${data.verdict}. Points: ${data.score}`);
      }

      // Refresh history
      fetchHistory(activeProblem._id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExecuting(false);
    }
  };

  // Submit whole test session
  const handleSubmitTest = async () => {
    if (!window.confirm('Are you absolutely sure you want to end your test? This will submit all code drafts for evaluation and close your session.')) return;
    
    try {
      const res = await fetch(apiUrl('/api/candidate/submit-test'), {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success('Test completed successfully! Redirecting to results...');
        navigate('/results');
      } else {
        throw new Error('Submit failed');
      }
    } catch (error) {
      toast.error('Failed to submit test. Please retry.');
    }
  };

  const handleAutoSubmitTest = async () => {
    try {
      await fetch(apiUrl('/api/candidate/submit-test'), {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      toast.info('Test auto-submitted.');
      navigate('/results');
    } catch (error) {
      navigate('/results');
    }
  };

  // Formatting remaining timer
  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="workspace-container">
      {/* Violation overlay modal */}
      {showWarningModal && (
        <div className="warning-overlay">
          <div className="warning-modal glass-panel">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--danger)' }}>
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              SECURITY PROTOCOL VIOLATION
            </h2>
            <p>
              Exiting fullscreen mode violates assessment policy rules. Your environment has been flagged.
            </p>
            <div className="warning-stats">
              Warnings: <span className="warning-highlight">{warnings}</span> / {warningLimit}
            </div>
            <button className="btn btn-primary" onClick={handleForceFullscreen}>
              Re-enter Fullscreen Mode
            </button>
          </div>
        </div>
      )}

      {/* Header bar */}
      <header className="workspace-header">
        <div className="workspace-brand">
          <svg className="logo-icon-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)', marginRight: '8px' }}>
            <polyline points="16 18 22 12 16 6"></polyline>
            <polyline points="8 6 2 12 8 18"></polyline>
          </svg>
          <span className="title-text">{testTitle}</span>
        </div>
        <div className="workspace-meta">
          <div className="warnings-badge">
            Warnings: <span className="warn-count">{warnings}</span> / {warningLimit}
          </div>
          <div className={`timer-badge ${remainingTime < 300 ? 'timer-danger' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span>{formatTime(remainingTime)}</span>
          </div>
          <button className="btn btn-danger" onClick={handleSubmitTest}>
            Finish Assessment
          </button>
        </div>
      </header>

      {/* Main panel layout */}
      <div className="workspace-main">
        {/* Left Drawer / Sidebar */}
        <aside className="workspace-sidebar">
          <div className="sidebar-header">Problems</div>
          <div className="problems-list">
            {problems.map((prob, idx) => {
              const sub = submissionMap[prob._id];
              const isAccepted = sub?.verdict === 'Accepted';
              const isSubmitted = !!sub;
              return (
                <button
                  key={prob._id}
                  className={`problem-item ${activeProblem?._id === prob._id ? 'active' : ''} ${isAccepted ? 'prob-accepted' : isSubmitted ? 'prob-attempted' : ''}`}
                  onClick={() => selectProblem(prob._id, prob)}
                >
                  <div className="prob-index">
                    {isAccepted ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--success)' }}>
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    ) : isSubmitted ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--warning, #f59e0b)' }}>
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                    ) : idx + 1}
                  </div>
                  <div className="prob-info">
                    <div className="prob-title-row">
                      <span className="prob-title">{prob.title}</span>
                      <span className={`badge badge-${prob.difficulty}`}>{prob.difficulty}</span>
                    </div>
                    {isSubmitted && (
                      <div className="prob-sub-status">
                        <span className={`sub-status-badge ${isAccepted ? 'sub-accepted' : 'sub-partial'}`}>
                          {sub.passedTestCases}/{sub.totalTestCases} passed
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Content body split pane */}
        <div className="workspace-content">
          <SplitPane
            direction="horizontal"
            initialSize={40}
            left={
              <div className="panel-container left-pane-container">
                <div className="panel-tabs">
                  <button
                    className={`panel-tab ${leftTab === 'description' ? 'active' : ''}`}
                    onClick={() => setLeftTab('description')}
                  >
                    Description
                  </button>
                  <button
                    className={`panel-tab ${leftTab === 'submissions' ? 'active' : ''}`}
                    onClick={() => setLeftTab('submissions')}
                  >
                    History ({previousSubmissions.length})
                  </button>
                </div>

                <div className="panel-content scrollable">
                  {leftTab === 'description' ? (
                    activeProblemDetail ? (
                      <div className="problem-description">
                        <div className="desc-title-row">
                          <h2>{activeProblemDetail.title}</h2>
                          <span className={`badge badge-${activeProblemDetail.difficulty}`}>
                            {activeProblemDetail.difficulty}
                          </span>
                        </div>
                        <div className="desc-text">
                          <p style={{ whiteSpace: 'pre-line' }}>{activeProblemDetail.description}</p>
                        </div>
                        
                        {activeProblemDetail.inputFormat && (
                          <div className="desc-section">
                            <h4>Input Format</h4>
                            <p>{activeProblemDetail.inputFormat}</p>
                          </div>
                        )}
                        {activeProblemDetail.outputFormat && (
                          <div className="desc-section">
                            <h4>Output Format</h4>
                            <p>{activeProblemDetail.outputFormat}</p>
                          </div>
                        )}

                        <div className="desc-examples">
                          {activeProblemDetail.examples.map((ex, i) => (
                            <div className="example-block" key={i}>
                              <h4>Example {i + 1}</h4>
                              <div className="example-content">
                                <div><strong>Input:</strong> <code>{ex.input}</code></div>
                                <div><strong>Output:</strong> <code>{ex.output}</code></div>
                                {ex.explanation && (
                                  <div style={{ marginTop: '6px' }}>
                                    <strong>Explanation:</strong> {ex.explanation}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {activeProblemDetail.constraints?.length > 0 && (
                          <div className="desc-section">
                            <h4>Constraints</h4>
                            <ul className="constraints-list">
                              {activeProblemDetail.constraints.map((c, i) => (
                                <li key={i}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="loading-placeholder">Loading description...</div>
                    )
                  ) : (
                    <div className="problem-history">
                      <h3>Submission Logs</h3>
                      {previousSubmissions.length === 0 ? (
                        <div className="empty-state">No submissions yet for this problem.</div>
                      ) : (
                        <div className="submissions-history-list">
                          {previousSubmissions.map((sub) => (
                            <div className="history-item glass-panel" key={sub._id}>
                              <div className="history-meta">
                                <span className={`history-verdict verdict-${sub.verdict.toLowerCase().replace(' ', '-')}`}>
                                  {sub.verdict}
                                </span>
                                <span className="history-score">{sub.score} pts</span>
                                <span className="history-time">{sub.executionTime} ms</span>
                              </div>
                              <div className="history-sub-date">
                                Submitted on: {new Date(sub.submittedAt).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            }
            right={
              <SplitPane
                direction="vertical"
                initialSize={65}
                top={
                  <div className="panel-container editor-pane-container">
                    <div className="editor-controls">
                      <div className="editor-selectors">
                        <select
                          className="select-lang"
                          value={editorLanguage}
                          onChange={(e) => handleLanguageChange(e.target.value)}
                        >
                          <option value="javascript">JavaScript (Node.js)</option>
                          <option value="python">Python (3.x)</option>
                          <option value="cpp">C++ (GCC 17)</option>
                          <option value="c">C (GCC)</option>
                        </select>
                        <button className="btn btn-secondary btn-sm" onClick={handleResetCode}>
                          Reset Code
                        </button>
                      </div>
                      <span className="autosave-tag">✓ Autosaved</span>
                    </div>
                    <div className="editor-wrapper">
                      <Editor
                        height="100%"
                        theme="vs-dark"
                        language={editorLanguage}
                        value={editorCode}
                        onChange={handleEditorChange}
                        options={{
                          minimap: { enabled: false },
                          fontSize: 14,
                          fontFamily: 'Fira Code, monospace',
                          lineNumbers: 'on',
                          automaticLayout: true,
                        }}
                      />
                    </div>
                  </div>
                }
                bottom={
                  <div className="panel-container console-pane-container">
                    <div className="console-header">
                      <div className="console-tabs">
                        <button
                          className={`console-tab ${consoleTab === 'testcase' ? 'active' : ''}`}
                          onClick={() => setConsoleTab('testcase')}
                        >
                          Test Cases
                        </button>
                        <button
                          className={`console-tab ${consoleTab === 'result' ? 'active' : ''}`}
                          onClick={() => setConsoleTab('result')}
                        >
                          Run Results
                        </button>
                      </div>
                      <div className="console-buttons">
                        <button className="btn btn-secondary btn-sm" onClick={handleRunCode} disabled={executing}>
                          {executing ? 'Executing...' : 'Run Code'}
                        </button>
                        <button className="btn btn-primary btn-sm" onClick={handleSubmitSolution} disabled={executing}>
                          {executing ? 'Evaluating...' : 'Submit Solution'}
                        </button>
                      </div>
                    </div>

                    <div className="console-content scrollable">
                      {consoleTab === 'testcase' ? (
                        <div className="testcase-editor">
                          <p className="testcase-info">
                            Use the sample case inputs below to test compile variables.
                          </p>
                          {activeProblemDetail?.testCases && (
                            <div className="samples-listing">
                              {activeProblemDetail.testCases.map((tc, index) => (
                                <div key={index} className="sample-item-box">
                                  <h5>Visible Case {index + 1}</h5>
                                  <pre className="input-preview">{tc.input}</pre>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="result-terminal">
                          {executing ? (
                            <div className="terminal-running">
                              <div className="loader"></div>
                              <p>Compiling code assets on sandbox. Please wait...</p>
                            </div>
                          ) : execResult ? (
                            execResult.type === 'run' ? (
                              <div className="results-run-list">
                                <div className={`verdict-header ${execResult.allPassed ? 'text-success' : 'text-danger'}`} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                                  {execResult.allPassed ? (
                                    <>
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--success)' }}>
                                        <polyline points="20 6 9 17 4 12"></polyline>
                                      </svg>
                                      Sample cases passed!
                                    </>
                                  ) : (
                                    <>
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--danger)' }}>
                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                      </svg>
                                      Mismatch on sample test cases
                                    </>
                                  )}
                                </div>
                                {execResult.results.map((res, i) => (
                                  <div key={i} className={`result-case-box ${res.passed ? 'passed' : 'failed'}`}>
                                    <div className="case-title">
                                      <span>Sample Case {i + 1}</span>
                                      <span className={`case-badge ${res.passed ? 'pass' : 'fail'}`}>
                                        {res.passed ? 'Passed' : 'Failed'}
                                      </span>
                                    </div>
                                    <div className="case-io">
                                      <div><strong>Input:</strong> <code>{res.input}</code></div>
                                      <div><strong>Expected:</strong> <code>{res.expectedOutput}</code></div>
                                      <div><strong>Actual:</strong> <code>{res.actualOutput || 'N/A'}</code></div>
                                      {res.error && (
                                        <div className="case-error">
                                          <strong>Error:</strong> <pre>{res.error}</pre>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="results-submit-detail">
                                <div className="submit-verdict-summary">
                                  <h3 className={`verdict-title verdict-${execResult.verdict.toLowerCase().replace(' ', '-')}`}>
                                    {execResult.verdict}
                                  </h3>
                                  <p className="verdict-metrics">
                                    Passed: <strong>{execResult.passedTestCases} / {execResult.totalTestCases}</strong> &bull; Score: <strong>{execResult.score} pts</strong> &bull; Max Time: <strong>{execResult.executionTime} ms</strong>
                                  </p>
                                </div>

                                <div className="results-run-list">
                                  {execResult.results.map((res, i) => (
                                    <div key={i} className={`result-case-box ${res.passed ? 'passed' : 'failed'}`}>
                                      <div className="case-title">
                                        <span>Test Case {i + 1}</span>
                                        <span className={`case-badge ${res.passed ? 'pass' : 'fail'}`}>
                                          {res.passed ? 'Passed' : 'Failed'}
                                        </span>
                                      </div>
                                      {res.input !== '[Hidden]' ? (
                                        <div className="case-io">
                                          <div><strong>Input:</strong> <code>{res.input}</code></div>
                                          <div><strong>Expected:</strong> <code>{res.expectedOutput}</code></div>
                                          <div><strong>Actual:</strong> <code>{res.actualOutput || 'N/A'}</code></div>
                                          {res.error && (
                                            <div className="case-error">
                                              <strong>Error:</strong> <pre>{res.error}</pre>
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <div className="case-io-hidden">
                                          Output evaluation hidden for security.
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )
                          ) : (
                            <div className="terminal-empty">
                              Click "Run Code" or "Submit Solution" to display output logs.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                }
              />
            }
          />
        </div>
      </div>

      {/* Floating webcam proctoring panel */}
      {antiCheating.webcamPlaceholder && <WebcamPlaceholder candidateToken={token} />}
    </div>
  );
}
