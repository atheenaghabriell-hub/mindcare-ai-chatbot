import React, { useEffect, useState } from 'react';
import { AdminAnalyticsData, api } from '../api';

interface AdminAnalyticsProps {
  onNavigate: (view: string) => void;
}

export const AdminAnalytics: React.FC<AdminAnalyticsProps> = ({ onNavigate }) => {
  const [metrics, setMetrics] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAdminAnalytics()
      .then(setMetrics)
      .catch((err) => alert(err.message || 'Failed to load admin metrics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !metrics) {
    return <div className="p-4 text-center text-secondary">Loading aggregate usage metrics...</div>;
  }

  return (
    <>
      <h1>Aggregate usage metrics</h1>
      <p className="muted">
        Counts only. This page does not display user identities, messages, mood details, or sentiment labels. AI usage logs contain metadata only, never prompts or responses.
      </p>

      <div className="grid mb-4">
        <section className="card">
          <div className="muted">Accounts</div>
          <div className="stat">{metrics.userCount}</div>
        </section>
        <section className="card">
          <div className="muted">Conversations</div>
          <div className="stat">{metrics.conversationCount}</div>
        </section>
        <section className="card">
          <div className="muted">Messages</div>
          <div className="stat">{metrics.messageCount}</div>
        </section>
        <section className="card">
          <div className="muted">Mood check-ins</div>
          <div className="stat">{metrics.moodLogCount}</div>
        </section>
        <section className="card">
          <div className="muted">Opt-in safety flags, last 30 days</div>
          <div className="stat">{metrics.crisisEventsLast30Days}</div>
        </section>
        <section className="card">
          <div className="muted">AI requests, last 30 days</div>
          <div className="stat">{metrics.aiRequestsLast30Days}</div>
        </section>
        <section className="card">
          <div className="muted">AI request failures</div>
          <div className="stat">{metrics.aiFailuresLast30Days}</div>
        </section>
      </div>

      <p>
        <button
          className="button secondary"
          type="button"
          onClick={() => onNavigate('admin-safety-reviews')}
        >
          Open metadata-only safety review queue
        </button>
      </p>
    </>
  );
};
