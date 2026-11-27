import React, { useState } from 'react';
import { api, User } from '../api';

interface RegisterProps {
  onRegisterSuccess: (user: User) => void;
  onNavigate: (view: string) => void;
  setStatusMessage: (msg: string) => void;
}

export const Register: React.FC<RegisterProps> = ({
  onRegisterSuccess,
  onNavigate,
  setStatusMessage,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirmation) {
      setError('Password confirmation does not match.');
      return;
    }

    if (!privacyAcknowledged) {
      setError('You must acknowledge the prototype privacy statement to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.register(name, email, password, privacyAcknowledged);
      setStatusMessage(res.message || 'Account created!');
      onRegisterSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: 520, margin: '24px auto' }}>
      <h1>Create your account</h1>
      <div className="notice warning mb-3">
        This student capstone prototype is not clinical care. Your account stores your conversations and mood entries. You can delete them by deleting your account.
      </div>

      {error && (
        <div className="alert alert-warning mb-3" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <label htmlFor="name">Name</label>
        <input
          id="name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={255}
          required
          placeholder="Your preferred name"
        />

        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          placeholder="your.email@example.com"
        />

        <label htmlFor="password">Password (at least 6 characters)</label>
        <input
          id="password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />

        <label htmlFor="password_confirmation">Confirm password</label>
        <input
          id="password_confirmation"
          name="password_confirmation"
          type="password"
          value={passwordConfirmation}
          onChange={(e) => setPasswordConfirmation(e.target.value)}
          autoComplete="new-password"
          required
        />

        <label className="d-flex align-items-start gap-2 fw-normal my-3">
          <input
            type="checkbox"
            checked={privacyAcknowledged}
            onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
            required
            style={{ width: 'auto', marginTop: 4 }}
          />
          <span className="small">
            I understand this is not a therapist or emergency service and that my entries are stored in this app.
          </span>
        </label>

        <p className="mt-3">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </p>
      </form>

      <p className="small mb-0">
        Already have an account?{' '}
        <button
          className="btn btn-link link-success p-0 text-decoration-none"
          type="button"
          onClick={() => onNavigate('login')}
        >
          Sign in
        </button>
      </p>
    </section>
  );
};
