import React, { useEffect, useState } from 'react';
import { api, SafetyReviewItem } from '../api';

interface AdminSafetyReviewsProps {
  onNavigate: (view: string) => void;
}

export const AdminSafetyReviews: React.FC<AdminSafetyReviewsProps> = ({ onNavigate }) => {
  const [events, setEvents] = useState<SafetyReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSafetyReviews()
      .then((res) => setEvents(res.events))
      .catch((err) => alert(err.message || 'Failed to load safety reviews queue'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-4 text-center text-secondary">Loading safety review queue...</div>;
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h1>Safety review metadata</h1>
        <button
          className="btn btn-outline-success btn-sm"
          type="button"
          onClick={() => onNavigate('admin-analytics')}
        >
          ← Back to metrics
        </button>
      </div>

      <div className="notice warning">
        This queue is not monitored continuously and is not an emergency response service. It contains only opt-in case references and timestamps; no user identity or message content is shown. Records expire after 30 days.
      </div>

      <section className="card">
        {events.length > 0 ? (
          events.map((event) => (
            <div key={event.id} className="mc-row">
              <span className="fw-medium">{event.caseHash}</span>
              <span className="muted">
                {new Date(event.detectedAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span className="muted small">
                Expires {new Date(event.expiresAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          ))
        ) : (
          <p className="muted">No active opt-in safety review records.</p>
        )}
      </section>
    </>
  );
};
