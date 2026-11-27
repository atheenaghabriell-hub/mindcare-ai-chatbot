import React, { useEffect, useState } from 'react';
import { api, User } from '../api';

interface PrivacySettingsProps {
  user: User;
  onUserUpdated: (u: User) => void;
  onLogout: () => void;
  setStatusMessage: (msg: string) => void;
}

export const PrivacySettings: React.FC<PrivacySettingsProps> = ({
  user,
  onUserUpdated,
  onLogout,
  setStatusMessage,
}) => {
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [geminiConsent, setGeminiConsent] = useState(Boolean(user.geminiDataSharingConsentedAt));
  const [contextMemory, setContextMemory] = useState(user.contextMemoryEnabled);
  const [crisisConsent, setCrisisConsent] = useState(Boolean(user.crisisReviewConsentedAt));
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.getPrivacy().then((res) => {
      setGeminiConfigured(res.geminiConfigured);
      setGeminiConsent(res.geminiConsent);
      setContextMemory(res.contextMemoryEnabled);
      setCrisisConsent(res.crisisReviewConsent);
    }).catch(console.error);
  }, []);

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updatePrivacy({
        gemini_consent: geminiConsent,
        context_memory_enabled: contextMemory,
        crisis_review_consent: crisisConsent,
      });
      onUserUpdated({
        ...user,
        geminiDataSharingConsentedAt: res.user.geminiConsent ? new Date().toISOString() : null,
        contextMemoryEnabled: res.user.contextMemoryEnabled,
        crisisReviewConsentedAt: res.user.crisisReviewConsent ? new Date().toISOString() : null,
      });
      setStatusMessage('Privacy preferences updated.');
    } catch (err: any) {
      alert(err.message || 'Failed to update privacy settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    if (!window.confirm('Permanently delete your account and all associated data?')) return;

    setDeleting(true);
    try {
      await api.deleteAccount(password);
      setStatusMessage('Your account and associated MindCare records were deleted.');
      onLogout();
    } catch (err: any) {
      alert(err.message || 'The password was not accepted.');
      setDeleting(false);
    }
  };

  return (
    <>
      <h1>Privacy and data controls</h1>
      <p className="muted">Choose how this capstone prototype handles your information.</p>

      <section className="card mb-4">
        <form onSubmit={handleSavePrivacy}>
          <h2>Gemini AI processing</h2>
          <p>
            When enabled, your message and up to 10 recent turns from the current conversation are sent to Google Gemini for a reply. Messages are stored in this app. Gemini availability and provider data handling depend on your configured Google account and applicable provider terms.
          </p>
          <p className="small">
            <strong>Configuration: </strong>
            {geminiConfigured
              ? 'API key is configured on the server.'
              : 'Gemini API key is not configured; fallback supportive responses are active.'}
          </p>
          <label className="d-flex align-items-center gap-2 mb-3 fw-normal">
            <input
              type="checkbox"
              checked={geminiConsent}
              onChange={(e) => setGeminiConsent(e.target.checked)}
              style={{ width: 'auto', margin: 0 }}
            />
            <span>I consent to send my chat messages to Gemini for responses.</span>
          </label>

          <h2>Context memory</h2>
          <p>
            When enabled, selected recent messages from your other conversations may also be included with a Gemini request. This is off by default.
          </p>
          <label className="d-flex align-items-center gap-2 mb-3 fw-normal">
            <input
              type="checkbox"
              checked={contextMemory}
              onChange={(e) => setContextMemory(e.target.checked)}
              style={{ width: 'auto', margin: 0 }}
            />
            <span>Allow selected recent history to inform Gemini replies.</span>
          </label>

          <h2>Optional safety review</h2>
          <p>
            If the simple phrase-based crisis check is triggered, opting in allows a supervisor to see only a case reference and timestamp for up to 30 days. No message text is included. This is not a monitored emergency service.
          </p>
          <label className="d-flex align-items-center gap-2 mb-4 fw-normal">
            <input
              type="checkbox"
              checked={crisisConsent}
              onChange={(e) => setCrisisConsent(e.target.checked)}
              style={{ width: 'auto', margin: 0 }}
            />
            <span>I explicitly opt in to metadata-only safety review.</span>
          </label>

          <p>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save privacy settings'}
            </button>
          </p>
        </form>
      </section>

      <section className="card">
        <h2>Delete account and data</h2>
        <p>
          Deleting your account permanently deletes your conversations, messages, mood entries, sentiment metadata, and safety-review metadata.
        </p>
        <form onSubmit={handleDeleteAccount}>
          <label htmlFor="delete-password">Confirm your password</label>
          <input
            id="delete-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            placeholder="Enter your current password"
          />
          <p className="mt-3">
            <button className="danger" type="submit" disabled={deleting || !password}>
              {deleting ? 'Deleting account...' : 'Delete my account and data'}
            </button>
          </p>
        </form>
      </section>
    </>
  );
};
