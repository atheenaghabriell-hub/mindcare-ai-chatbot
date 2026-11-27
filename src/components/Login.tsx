import React, { useState } from 'react';
import { api, User } from '../api';

interface LoginProps {
  initialAdminMode?: boolean;
  onLoginSuccess: (user: User) => void;
  onNavigate: (view: string) => void;
  setStatusMessage: (msg: string) => void;
}

export const Login: React.FC<LoginProps> = ({
  initialAdminMode = false,
  onLoginSuccess,
  onNavigate,
  setStatusMessage,
}) => {
  const [adminMode, setAdminMode] = useState(initialAdminMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await api.login(email, password, adminMode);
      setStatusMessage(adminMode ? 'Signed in to administrator dashboard.' : 'Welcome back!');
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'The sign-in details were not accepted.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoUser = () => {
    setEmail('demo@mindcare.internal');
    setPassword('password123');
    setAdminMode(false);
    setError(null);
  };

  const fillAdmin = () => {
    setEmail('admin@mindcare.internal');
    setPassword('admin12345');
    setAdminMode(true);
    setError(null);
  };

  return (
    <section className="card" style={{ maxWidth: 480, margin: '24px auto' }}>
      <h1>{adminMode ? 'Administrator sign in' : 'Welcome back'}</h1>
      <p className="muted">
        {adminMode
          ? 'Use your existing administrator account. This page does not grant admin access.'
          : 'Sign in to view your private MindCare workspace.'}
      </p>

      {error && (
        <div className="alert alert-warning mb-3" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          autoFocus
          placeholder="your.email@example.com"
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />

        {!adminMode && (
          <label className="d-flex align-items-center gap-2 fw-normal my-2">
            <input type="checkbox" name="remember" style={{ width: 'auto', margin: 0 }} defaultChecked />
            <span>Keep me signed in</span>
          </label>
        )}

        <p className="mt-3">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </p>
      </form>

      <div className="p-3 my-3 rounded bg-light border">
        <p className="small text-secondary mb-2 fw-medium">Quick Demo Credentials:</p>
        <div className="d-flex gap-2 flex-wrap">
          <button
            type="button"
            className="btn btn-outline-success btn-sm"
            onClick={fillDemoUser}
          >
            Use Alex Rivera (User)
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={fillAdmin}
          >
            Use Dr. Vance (Admin)
          </button>
        </div>
      </div>

      {adminMode ? (
        <p className="small mb-0">
          <button
            className="btn btn-link link-success p-0 text-decoration-none"
            type="button"
            onClick={() => setAdminMode(false)}
          >
            Return to regular sign in
          </button>
        </p>
      ) : (
        <>
          <p className="small mb-1">
            New here?{' '}
            <button
              className="btn btn-link link-success p-0 text-decoration-none"
              type="button"
              onClick={() => onNavigate('register')}
            >
              Create an account
            </button>
          </p>
          <p className="small mb-0">
            Administrator?{' '}
            <button
              className="btn btn-link link-success p-0 text-decoration-none"
              type="button"
              onClick={() => setAdminMode(true)}
            >
              Admin sign in
            </button>
          </p>
        </>
      )}
    </section>
  );
};
