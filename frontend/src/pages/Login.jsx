import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { apiUrl, parseJsonResponse } from '../utils/api';
import './Login.css';

export default function Login() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const type = searchParams.get('type');
    setIsAdmin(type === 'admin');
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const baseUrl = apiUrl('/api');

    try {
      if (isAdmin) {
        // Admin Login
        const response = await fetch(`${baseUrl}/auth/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await parseJsonResponse(response);
        if (!response.ok) {
          throw new Error(data.message || 'Login failed');
        }

        localStorage.setItem('admin_token', data.token);
        localStorage.setItem('admin_user', JSON.stringify(data.admin));
        toast.success(`Welcome back, ${data.admin.username}!`);
        navigate('/admin');
      } else {
        // Candidate Login
        const response = await fetch(`${baseUrl}/auth/candidate/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, token }),
        });

        const data = await parseJsonResponse(response);
        if (!response.ok) {
          throw new Error(data.message || 'Authentication failed');
        }

        localStorage.setItem('candidate_token', data.token);
        localStorage.setItem('candidate_info', JSON.stringify(data.candidate));
        toast.success('Access code verified! Opening instructions...');
        navigate('/instructions');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-background"></div>
      <div className="login-card glass-panel">
        <div className="login-header">
          <div className="login-logo" onClick={() => navigate('/')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }}>
              <polyline points="16 18 22 12 16 6"></polyline>
              <polyline points="8 6 2 12 8 18"></polyline>
            </svg>
            <span style={{ fontWeight: 800, fontSize: '1.2rem', letterSpacing: '0.05em' }}>LATRO<span style={{ color: 'var(--primary)' }}>ASSESS</span></span>
          </div>
          <h2>{isAdmin ? 'Admin Dashboard Sign In' : 'Candidate Assessment Access'}</h2>
          <p>{isAdmin ? 'Secure credentials access' : 'Enter the verification details sent in your invitation'}</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              placeholder="e.g. name@company.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {isAdmin ? (
            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="token">Invitation Test Token</label>
              <input
                type="text"
                id="token"
                placeholder="e.g. a1b2c3d4"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Validating Session...' : isAdmin ? 'Access Console' : 'Enter Assessment Room'}
          </button>
        </form>

        <div className="login-footer-links">
          {isAdmin ? (
            <button className="link-btn" onClick={() => navigate('/login?type=candidate')}>
              Are you a Candidate? Login here
            </button>
          ) : (
            <button className="link-btn" onClick={() => navigate('/login?type=admin')}>
              Administrator? Login here
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
