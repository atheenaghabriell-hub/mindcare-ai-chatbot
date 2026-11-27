import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { api, DashboardData, User } from '../api';

interface DashboardProps {
  user: User;
  onNavigate: (view: string, param?: string) => void;
  setStatusMessage: (msg: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onNavigate, setStatusMessage }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMood, setSelectedMood] = useState('');
  const [selectedIntensity, setSelectedIntensity] = useState('');
  const [submittingMood, setSubmittingMood] = useState(false);
  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const loadDashboard = async () => {
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!data || !chartCanvasRef.current || !data.moodChartData.labels.length) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const moodColors: Record<string, string> = {
      very_low: '#c56a72',
      low: '#d69a62',
      neutral: '#8b9a91',
      good: '#62a88a',
      very_good: '#38866a',
    };

    const ctx = chartCanvasRef.current.getContext('2d');
    if (!ctx) return;

    chartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.moodChartData.labels,
        datasets: [
          {
            label: 'Self-reported mood intensity',
            data: data.moodChartData.intensities,
            borderColor: '#438f72',
            backgroundColor: 'rgba(67, 143, 114, 0.12)',
            pointBackgroundColor: data.moodChartData.moods.map((m) => moodColors[m] ?? '#438f72'),
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 5,
            tension: 0.25,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(context) {
                const mood = data.moodChartData.moods[context.dataIndex]?.replace(/_/g, ' ') ?? 'check-in';
                return `${mood}: ${context.parsed.y}/5`;
              },
            },
          },
        },
        scales: {
          y: {
            min: 1,
            max: 5,
            ticks: { stepSize: 1 },
            title: { display: true, text: 'Intensity (1–5)' },
          },
          x: {
            grid: { display: false },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [data]);

  const handleStartNewConversation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const nowStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const res = await api.createConversation(`Reflection ${nowStr}`);
      onNavigate('chat', res.conversation.id);
    } catch (err: any) {
      alert(err.message || 'Could not start conversation');
    }
  };

  const handleMoodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMood) return;
    setSubmittingMood(true);
    try {
      await api.logMood(selectedMood, selectedIntensity ? Number(selectedIntensity) : null);
      setSelectedMood('');
      setSelectedIntensity('');
      setStatusMessage('Mood entry saved.');
      await loadDashboard();
    } catch (err: any) {
      alert(err.message || 'Failed to save mood entry.');
    } finally {
      setSubmittingMood(false);
    }
  };

  if (loading || !data) {
    return <div className="p-4 text-center text-secondary">Loading your private workspace...</div>;
  }

  const getMoodBadgeClass = (mood: string) => {
    switch (mood) {
      case 'very_low':
        return 'text-bg-danger';
      case 'low':
        return 'mood-badge-orange';
      case 'neutral':
        return 'text-bg-warning';
      case 'good':
        return 'text-bg-success';
      case 'very_good':
        return 'text-bg-primary';
      default:
        return 'text-bg-light';
    }
  };

  return (
    <>
      <section className="dashboard-hero p-4 p-md-5 mb-4">
        <div className="row align-items-center g-4">
          <div className="col-lg-8">
            <span className="badge rounded-pill text-bg-success-subtle text-success-emphasis mb-3">
              Your private wellbeing space
            </span>
            <h1 className="display-6 fw-semibold mb-2">Welcome back, {user.name}</h1>
            <p className="lead text-secondary mb-0">
              Take a moment to reflect and track your emotional well-being. Small steps can make space for self-understanding.
            </p>
          </div>
          <div className="col-lg-4 text-lg-end">
            <button className="btn btn-success btn-lg" type="button" onClick={() => handleStartNewConversation()}>
              Start new conversation
            </button>
          </div>
        </div>
        <p className="small text-secondary mt-4 mb-0">
          Mood and sentiment features are reflective tools, not a diagnosis or clinical assessment.
        </p>
      </section>

      <section className="row g-3 mb-4" aria-label="Your activity summary">
        <div className="col-sm-6 col-xl-4">
          <article className="card dashboard-stat-card">
            <div className="d-flex align-items-start justify-content-between mb-3">
              <span className="text-secondary fw-medium">Conversations</span>
              <span className="dashboard-stat-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" />
                  <path d="M8 11h8M8 14h5" />
                </svg>
              </span>
            </div>
            <div className="dashboard-stat-value mb-2">{data.conversationCount}</div>
            <button
              className="btn btn-link link-success p-0 text-decoration-none"
              onClick={() => onNavigate('conversations')}
            >
              View your history
            </button>
          </article>
        </div>
        <div className="col-sm-6 col-xl-4">
          <article className="card dashboard-stat-card">
            <div className="d-flex align-items-start justify-content-between mb-3">
              <span className="text-secondary fw-medium">Mood check-ins</span>
              <span className="dashboard-stat-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M20.8 8.6c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z" />
                </svg>
              </span>
            </div>
            <div className="dashboard-stat-value mb-2">{data.moodCount}</div>
            <a className="link-success text-decoration-none" href="#mood-checkin">
              Record a check-in
            </a>
          </article>
        </div>
        <div className="col-sm-6 col-xl-4">
          <article className="card dashboard-stat-card">
            <div className="d-flex align-items-start justify-content-between mb-3">
              <span className="text-secondary fw-medium">Recent reflections</span>
              <span className="dashboard-stat-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M12 3v18M3 12h18" />
                  <path d="m5.6 5.6 12.8 12.8M18.4 5.6 5.6 18.4" />
                </svg>
              </span>
            </div>
            <div className="dashboard-stat-value mb-2">{data.totalRecentMessages}</div>
            <span className="text-secondary small">Messages across your latest conversations</span>
          </article>
        </div>
      </section>

      <section className="row g-4 mb-4">
        <div className="col-lg-7">
          <article className="card h-100 p-4">
            <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
              <div>
                <h2 className="h4 mb-1">Recent conversations</h2>
                <p className="text-secondary mb-0">Your private reflections, all in one place.</p>
              </div>
              <button
                className="btn btn-outline-success btn-sm flex-shrink-0"
                onClick={() => onNavigate('conversations')}
              >
                View all
              </button>
            </div>

            {data.recentConversations.length > 0 ? (
              data.recentConversations.map((conv) => (
                <article
                  key={conv.id}
                  className="conversation-card d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3"
                >
                  <div className="min-w-0">
                    <h3 className="h6 fw-semibold text-body text-truncate mb-1">{conv.title}</h3>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="badge rounded-pill text-bg-light">
                        {conv.messagesCount} {conv.messagesCount === 1 ? 'message' : 'messages'}
                      </span>
                      <time className="small text-secondary">
                        {new Date(conv.lastMessageAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-success btn-sm flex-shrink-0"
                    onClick={() => onNavigate('chat', conv.id)}
                  >
                    Open conversation
                  </button>
                </article>
              ))
            ) : (
              <div className="dashboard-empty-state text-center py-4">
                <p className="text-secondary mb-3">No conversations yet.</p>
                <button
                  className="btn btn-outline-success"
                  type="button"
                  onClick={() => handleStartNewConversation()}
                >
                  Start your first conversation
                </button>
              </div>
            )}

            {data.recentConversations.length > 0 && (
              <button
                className="btn btn-outline-success mt-3"
                type="button"
                onClick={() => handleStartNewConversation()}
              >
                Start another conversation
              </button>
            )}
          </article>
        </div>

        <div className="col-lg-5">
          <article className="card h-100 p-4">
            <h2 className="h4 mb-1">Mood trend</h2>
            <p className="text-secondary small mb-3" id="mood-chart-description">
              Your last 7 self-reported check-ins. This is not a clinical assessment.
            </p>
            {data.moods.length > 0 ? (
              <div className="mood-chart-wrap">
                <canvas
                  ref={chartCanvasRef}
                  id="mood-trend-chart"
                  role="img"
                  aria-label="Chart of your last 7 mood check-in intensity scores"
                  aria-describedby="mood-chart-description"
                ></canvas>
              </div>
            ) : (
              <div className="d-flex flex-column flex-grow-1 justify-content-center align-items-center text-center py-4">
                <span className="dashboard-stat-icon mb-3" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M3 17 9 11l4 4 8-9" />
                    <path d="M15 6h6v6" />
                  </svg>
                </span>
                <p className="text-secondary mb-3">No mood entries recorded.</p>
                <a className="btn btn-outline-success btn-sm" href="#mood-checkin">
                  Record your first mood
                </a>
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="row g-4 mb-4" id="mood-checkin">
        <div className="col-lg-7">
          <article className="card p-4 h-100">
            <h2 className="h4 mb-1">How are you feeling today?</h2>
            <p className="text-secondary mb-3">
              Choose the mood that feels closest. There are no right or wrong answers.
            </p>
            <form onSubmit={handleMoodSubmit}>
              <div className="row g-3 align-items-end">
                <div className="col-md-5">
                  <label className="form-label" htmlFor="mood">
                    Mood
                  </label>
                  <select
                    className="form-select"
                    id="mood"
                    value={selectedMood}
                    onChange={(e) => setSelectedMood(e.target.value)}
                    required
                  >
                    <option value="">Choose one</option>
                    <option value="very_low">Very low</option>
                    <option value="low">Low</option>
                    <option value="neutral">Neutral</option>
                    <option value="good">Good</option>
                    <option value="very_good">Very good</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="intensity">
                    Intensity (optional)
                  </label>
                  <select
                    className="form-select"
                    id="intensity"
                    value={selectedIntensity}
                    onChange={(e) => setSelectedIntensity(e.target.value)}
                  >
                    <option value="">Skip</option>
                    <option value="1">1 of 5</option>
                    <option value="2">2 of 5</option>
                    <option value="3">3 of 5</option>
                    <option value="4">4 of 5</option>
                    <option value="5">5 of 5</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <button className="btn btn-success w-100" type="submit" disabled={submittingMood}>
                    {submittingMood ? 'Saving...' : 'Save check-in'}
                  </button>
                </div>
              </div>
            </form>
          </article>
        </div>

        <div className="col-lg-5">
          <article className="card p-4 h-100">
            <h2 className="h4 mb-3">Recent mood check-ins</h2>
            {data.moods.length > 0 ? (
              data.moods.map((m) => {
                const label = m.mood.replace('_', ' ');
                return (
                  <div key={m.id} className="d-flex justify-content-between align-items-center gap-2 py-2 border-bottom">
                    <span>
                      <span className={`badge rounded-pill text-capitalize ${getMoodBadgeClass(m.mood)}`}>
                        {label}
                      </span>
                      {m.intensity && (
                        <span className="small text-secondary ms-1">Intensity {m.intensity}/5</span>
                      )}
                    </span>
                    <time className="small text-secondary flex-shrink-0">
                      {new Date(m.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </time>
                  </div>
                );
              })
            ) : (
              <div className="dashboard-empty-state">
                <p className="text-secondary mb-3">No mood entries recorded.</p>
                <a className="btn btn-outline-success btn-sm" href="#mood-checkin">
                  Record your first mood
                </a>
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="card ai-insight-card p-4 mb-4" aria-labelledby="ai-insight-title">
        <div className="d-flex align-items-start gap-3">
          <span className="dashboard-stat-icon flex-shrink-0" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
              <path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z" />
            </svg>
          </span>
          <div>
            <h2 className="h5 mb-2" id="ai-insight-title">
              AI Reflection Insight
            </h2>
            <p className="text-body-secondary mb-2">{data.reflectionInsight}</p>
            <p className="small text-secondary mb-0">
              This is a simple reflection based on your recent check-ins, not an AI-generated assessment.
            </p>
          </div>
        </div>
      </section>

      <div className="alert alert-warning border-warning-subtle mb-0" role="note">
        <h2 className="h5 alert-heading">Need urgent help?</h2>
        <p className="mb-0">
          If you or someone else may be in immediate danger, contact your local emergency number or go to the nearest emergency department. MindCare cannot monitor emergencies.
        </p>
      </div>
    </>
  );
};
