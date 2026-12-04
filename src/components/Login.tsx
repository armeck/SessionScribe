import React, { useState } from 'react';
import { api, ApiError, type AuthStatus } from '../services/api';

interface LoginProps {
  authStatus: AuthStatus;
  onAuthenticated: (token: string, username: string) => void;
}

export const Login: React.FC<LoginProps> = ({ authStatus, onAuthenticated }) => {
  const [username, setUsername] = useState(authStatus.defaultUsername || 'clinician');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isFirstRunSetup = !authStatus.initialized;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isFirstRunSetup) {
      if (password.length < 12) {
        setError('Password must be at least 12 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Password and confirmation do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isFirstRunSetup) {
        const res = await api.setupClinician({
          username,
          password,
          confirmPassword,
        });
        onAuthenticated(res.token, res.username);
      } else {
        const res = await api.login({ username, password });
        onAuthenticated(res.token, res.username);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the SessionScribe server.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card">
      <p className="eyebrow">Private clinical workspace</p>
      <h1>{isFirstRunSetup ? 'Set up clinician access' : 'Unlock SessionScribe'}</h1>
      <p className="muted">
        {isFirstRunSetup
          ? 'Create your single-clinician password (at least 12 characters) to initialize this workspace. Sessions lock automatically after 15 minutes of inactivity.'
          : 'Your session will lock automatically after 15 minutes.'}
      </p>

      <form onSubmit={handleSubmit} className="stack">
        <div className="field">
          <label htmlFor="id_username">Username</label>
          <input
            id="id_username"
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="id_password">Password</label>
          <input
            id="id_password"
            type="password"
            required
            autoFocus
            autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
            minLength={isFirstRunSetup ? 12 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              isFirstRunSetup
                ? 'Choose a unique 12+ character password'
                : 'Enter clinician password'
            }
          />
        </div>

        {isFirstRunSetup && (
          <div className="field">
            <label htmlFor="id_confirm_password">Confirm password</label>
            <input
              id="id_confirm_password"
              type="password"
              required
              autoComplete="new-password"
              minLength={12}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
            />
          </div>
        )}

        {error && <p className="error">{error}</p>}

        <button className="button primary" type="submit" disabled={submitting}>
          {submitting
            ? 'Please wait…'
            : isFirstRunSetup
              ? 'Create password and unlock'
              : 'Unlock'}
        </button>
      </form>
    </section>
  );
};
