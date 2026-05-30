import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import { useToast } from '../components/Toast';
import './ProblemManagement.css';
import { apiUrl } from '../utils/api';

export default function ProblemManagement() {
  const navigate = useNavigate();
  const toast = useToast();
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Form Fields State
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('easy');
  const [description, setDescription] = useState('');
  const [constraints, setConstraints] = useState(['']);
  const [inputFormat, setInputFormat] = useState('');
  const [outputFormat, setOutputFormat] = useState('');
  
  // Dynamic Arrays for Examples and TestCases
  const [examples, setExamples] = useState([{ input: '', output: '', explanation: '' }]);
  const [testCases, setTestCases] = useState([{ input: '', expectedOutput: '', isHidden: false }]);
  
  // Languages templates
  const [jsCode, setJsCode] = useState('');
  const [jsDriver, setJsDriver] = useState('');
  const [pyCode, setPyCode] = useState('');
  const [pyDriver, setPyDriver] = useState('');

  const token = localStorage.getItem('admin_token');

  const fetchProblems = async () => {
    try {
      const res = await fetch(apiUrl('/api/admin/problems'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProblems(data);
      }
    } catch (err) {
      toast.error('Failed to load problems');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      navigate('/login?type=admin');
      return;
    }
    fetchProblems();
  }, [token]);

  const handleAddProblemClick = () => {
    setEditingId(null);
    setTitle('');
    setDifficulty('easy');
    setDescription('');
    setConstraints(['']);
    setInputFormat('');
    setOutputFormat('');
    setExamples([{ input: '', output: '', explanation: '' }]);
    setTestCases([{ input: '', expectedOutput: '', isHidden: false }]);
    
    // Set some useful helper starter skeletons
    setJsCode(`function solve(input) {\n    // Write your code here\n}`);
    setJsDriver(`const fs = require('fs');\ntry {\n  const input = JSON.parse(fs.readFileSync(0, 'utf-8'));\n  console.log(JSON.stringify(solve(input)));\n} catch (e) {\n  console.error(e.message);\n  process.exit(1);\n}`);
    setPyCode(`def solve(input):\n    # Write your code here\n    pass`);
    setPyDriver(`import json\nimport sys\ntry:\n    input_data = json.loads(sys.stdin.read())\n    res = solve(input_data)\n    print(json.dumps(res))\nexcept Exception as e:\n    print(str(e), file=sys.stderr)\n    sys.exit(1)`);
    
    setShowForm(true);
  };

  const handleEditClick = async (probId) => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/admin/problems/${probId}`), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setEditingId(probId);
      setTitle(data.title);
      setDifficulty(data.difficulty);
      setDescription(data.description);
      setConstraints(data.constraints.length > 0 ? data.constraints : ['']);
      setInputFormat(data.inputFormat || '');
      setOutputFormat(data.outputFormat || '');
      setExamples(data.examples);
      setTestCases(data.testCases);

      const js = data.starterCode.find(s => s.language === 'javascript') || { code: '', driver: '' };
      const py = data.starterCode.find(s => s.language === 'python') || { code: '', driver: '' };

      setJsCode(js.code);
      setJsDriver(js.driver || '');
      setPyCode(py.code);
      setPyDriver(py.driver || '');

      setShowForm(true);
    } catch (error) {
      toast.error('Failed to load problem details');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (probId) => {
    if (!window.confirm('Are you sure you want to delete this problem from the library?')) return;
    try {
      const res = await fetch(apiUrl(`/api/admin/problems/${probId}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success('Problem deleted.');
        fetchProblems();
      } else {
        throw new Error();
      }
    } catch (err) {
      toast.error('Delete operation failed.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const body = {
      title,
      difficulty,
      description,
      constraints: constraints.filter(c => c.trim() !== ''),
      inputFormat,
      outputFormat,
      examples,
      testCases,
      starterCode: [
        { language: 'javascript', code: jsCode, driver: jsDriver },
        { language: 'python', code: pyCode, driver: pyDriver }
      ]
    };

    const method = editingId ? 'PUT' : 'POST';
    const url = editingId 
      ? apiUrl(`/api/admin/problems/${editingId}`)
      : apiUrl('/api/admin/problems');

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');

      toast.success(editingId ? 'Problem updated!' : 'Problem created!');
      setShowForm(false);
      fetchProblems();
    } catch (error) {
      toast.error(error.message);
    }
  };

  // Helper arrays builders
  const handleConstraintChange = (idx, value) => {
    const list = [...constraints];
    list[idx] = value;
    setConstraints(list);
  };

  const addConstraintField = () => setConstraints([...constraints, '']);
  const removeConstraintField = (idx) => setConstraints(constraints.filter((_, i) => i !== idx));

  const handleExampleChange = (idx, field, value) => {
    const list = [...examples];
    list[idx][field] = value;
    setExamples(list);
  };

  const addExampleField = () => setExamples([...examples, { input: '', output: '', explanation: '' }]);
  const removeExampleField = (idx) => setExamples(examples.filter((_, i) => i !== idx));

  const handleTestCaseChange = (idx, field, value) => {
    const list = [...testCases];
    list[idx][field] = value;
    setTestCases(list);
  };

  const addTestCaseField = () => setTestCases([...testCases, { input: '', expectedOutput: '', isHidden: false }]);
  const removeTestCaseField = (idx) => setTestCases(testCases.filter((_, i) => i !== idx));

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>Problem Library</h1>
            <p className="admin-subtitle">Add, edit, or customize programming challenges.</p>
          </div>
          {!showForm && (
            <button className="btn btn-primary" onClick={handleAddProblemClick}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              Create New Problem
            </button>
          )}
        </header>

        {showForm ? (
          <form onSubmit={handleSave} className="problem-editor-form glass-panel">
            <h2>{editingId ? 'Edit Challenge' : 'Create Custom Challenge'}</h2>
            
            <div className="form-row-2">
              <div className="form-group">
                <label>Problem Title</label>
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Difficulty</label>
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Description (Supports Markdown/HTML formatting)</label>
              <textarea rows="6" required value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label>Input Specifications</label>
                <input type="text" value={inputFormat} onChange={(e) => setInputFormat(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Output Specifications</label>
                <input type="text" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value)} />
              </div>
            </div>

            {/* Constraints */}
            <div className="form-section-builder">
              <div className="builder-header">
                <h4>Constraints</h4>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addConstraintField}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  Add
                </button>
              </div>
              {constraints.map((c, i) => (
                <div className="builder-row" key={i}>
                  <input type="text" value={c} onChange={(e) => handleConstraintChange(i, e.target.value)} placeholder="e.g. 1 <= s.length <= 10^5" />
                  {constraints.length > 1 && (
                    <button type="button" className="btn-icon" onClick={() => removeConstraintField(i)}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Examples */}
            <div className="form-section-builder">
              <div className="builder-header">
                <h4>Visual Examples (Markdown description tab)</h4>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addExampleField}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  Add Example
                </button>
              </div>
              {examples.map((ex, i) => (
                <div className="builder-row-group glass-panel" key={i}>
                  <div className="builder-row-header">
                    <span>Example {i + 1}</span>
                    {examples.length > 1 && (
                      <button type="button" className="btn-icon" onClick={() => removeExampleField(i)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        Delete Example
                      </button>
                    )}
                  </div>
                  <div className="form-row-2">
                    <div className="form-group">
                      <label>Input (e.g. &#123; "word": "cat" &#125;)</label>
                      <input type="text" required value={ex.input} onChange={(e) => handleExampleChange(i, 'input', e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Expected Output</label>
                      <input type="text" required value={ex.output} onChange={(e) => handleExampleChange(i, 'output', e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Explanation (Optional)</label>
                    <input type="text" value={ex.explanation} onChange={(e) => handleExampleChange(i, 'explanation', e.target.value)} />
                  </div>
                </div>
              ))}
            </div>

            {/* Testcases */}
            <div className="form-section-builder">
              <div className="builder-header">
                <h4>Test Cases (Used for code grading)</h4>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addTestCaseField}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  Add Test Case
                </button>
              </div>
              {testCases.map((tc, i) => (
                <div className="builder-row-group glass-panel" key={i}>
                  <div className="builder-row-header">
                    <span>Test Case {i + 1}</span>
                    {testCases.length > 1 && (
                      <button type="button" className="btn-icon" onClick={() => removeTestCaseField(i)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        Delete Case
                      </button>
                    )}
                  </div>
                  <div className="form-row-2">
                    <div className="form-group">
                      <label>Input JSON</label>
                      <input type="text" required value={tc.input} onChange={(e) => handleTestCaseChange(i, 'input', e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Expected Output JSON</label>
                      <input type="text" required value={tc.expectedOutput} onChange={(e) => handleTestCaseChange(i, 'expectedOutput', e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group inline-checkbox">
                    <label className="checkbox-container">
                      <input type="checkbox" checked={tc.isHidden} onChange={(e) => handleTestCaseChange(i, 'isHidden', e.target.checked)} />
                      <span className="checkmark"></span>
                      <span className="checkbox-text">Hidden from Candidate workspace console results</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {/* Code Templates */}
            <div className="form-section-builder">
              <h4>JavaScript Templates & Wrappers</h4>
              <div className="form-group">
                <label>Starter Code template shown to Candidate</label>
                <textarea rows="4" className="code-font" required value={jsCode} onChange={(e) => setJsCode(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Driver Runner template (Reads stdin, parses, calls solve, prints JSON output)</label>
                <textarea rows="4" className="code-font" required value={jsDriver} onChange={(e) => setJsDriver(e.target.value)} />
              </div>
            </div>

            <div className="form-section-builder">
              <h4>Python Templates & Wrappers</h4>
              <div className="form-group">
                <label>Starter Code template shown to Candidate</label>
                <textarea rows="4" className="code-font" required value={pyCode} onChange={(e) => setPyCode(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Driver Runner template (Reads stdin, parses, calls solve, prints JSON output)</label>
                <textarea rows="4" className="code-font" required value={pyDriver} onChange={(e) => setPyDriver(e.target.value)} />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Problem Asset</button>
            </div>
          </form>
        ) : (
          <section className="problems-library-section glass-panel">
            {loading ? (
              <div className="loading-placeholder">Syncing library...</div>
            ) : problems.length === 0 ? (
              <div className="empty-state">No problems available in library. Click "Create New Problem" to begin.</div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Difficulty</th>
                    <th>Date Configured</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {problems.map((p) => (
                    <tr key={p._id}>
                      <td><strong>{p.title}</strong></td>
                      <td>
                        <span className={`badge badge-${p.difficulty}`}>{p.difficulty}</span>
                      </td>
                      <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td className="actions-cell">
                        <button className="btn btn-secondary btn-sm" onClick={() => handleEditClick(p._id)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p._id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
