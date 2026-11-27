import React, { useEffect, useRef, useState } from 'react';
import { api, CompanionRole, MessageItem, User } from '../api';

interface ChatRoomProps {
  conversationId: string;
  user: User;
  onUserUpdated: (user: User) => void;
  onNavigate: (view: string, param?: string) => void;
  setStatusMessage: (msg: string) => void;
}

const ROLE_OPTIONS: Array<{ value: CompanionRole; label: string; description: string }> = [
  {
    value: 'supportive',
    label: 'Supportive Listener',
    description: 'Warm, empathetic check-ins and gentle next steps.',
  },
  {
    value: 'reflection',
    label: 'Guided Reflection',
    description: 'Thoughtful questions to help unpack feelings and patterns.',
  },
  {
    value: 'grounding',
    label: 'Calm & Grounding',
    description: 'Breathing cues and calming grounding exercises.',
  },
];

const STARTER_PROMPTS = [
  "I've been feeling stressed today and want to talk it through.",
  'Help me reflect on what went well and what felt heavy today.',
  'Can you guide me through a quick 2-minute grounding exercise?',
];

export const ChatRoom: React.FC<ChatRoomProps> = ({
  conversationId,
  user,
  onUserUpdated,
  onNavigate,
  setStatusMessage,
}) => {
  const [conversation, setConversation] = useState<{ id: string; title: string } | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [content, setContent] = useState('');
  const [roleMode, setRoleMode] = useState<CompanionRole>('supportive');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [enablingConsent, setEnablingConsent] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [safetyAlert, setSafetyAlert] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadConversation = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await api.getConversation(conversationId);
      setConversation(res.conversation);
      setMessages(res.messages);
    } catch (err: any) {
      setErrorBanner(err.message || 'Could not load conversation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setConfirmingDelete(false);
    setSafetyAlert(null);
    setErrorBanner(null);
    loadConversation();
  }, [conversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleDelete = async () => {
    try {
      await api.deleteConversation(conversationId);
      setStatusMessage('Conversation deleted.');
      onNavigate('conversations');
    } catch (err: any) {
      setErrorBanner(err.message || 'Failed to delete conversation.');
      setConfirmingDelete(false);
    }
  };

  const handleEnableGeminiConsent = async () => {
    setEnablingConsent(true);
    setErrorBanner(null);
    try {
      const res = await api.updatePrivacy({
        gemini_consent: true,
        context_memory_enabled: user.contextMemoryEnabled,
        crisis_review_consent: Boolean(user.crisisReviewConsentedAt),
      });
      onUserUpdated({
        ...user,
        geminiDataSharingConsentedAt: res.user.geminiConsent ? new Date().toISOString() : null,
      });
      setStatusMessage('Gemini AI chat enabled.');
    } catch (err: any) {
      setErrorBanner(err.message || 'Could not enable Gemini AI chat.');
    } finally {
      setEnablingConsent(false);
    }
  };

  const submitMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setContent('');
    setSending(true);
    setSafetyAlert(null);
    setErrorBanner(null);

    const tempUserId = `temp_u_${Date.now()}`;
    const tempAssistantId = `temp_a_${Date.now()}`;

    const tempUserMsg: MessageItem = {
      id: tempUserId,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const tempAssistantMsg: MessageItem = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg, tempAssistantMsg]);

    try {
      let streamedText = '';

      await api.sendMessageStream(conversationId, trimmed, roleMode, {
        onUserMessage: (realUserMsg) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempUserId ? realUserMsg : m))
          );
        },
        onChunk: (chunkText) => {
          streamedText += chunkText;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: streamedText } : m
            )
          );
        },
        onDone: ({ assistantMessage, updatedTitle }) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? assistantMessage : m))
          );
          if (updatedTitle) {
            setConversation((prev) => (prev ? { ...prev, title: updatedTitle } : prev));
          }
        },
        onCrisis: ({ userMessage, assistantMessage, status }) => {
          setSafetyAlert(status);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id === tempUserId) return userMessage;
              if (m.id === tempAssistantId) return assistantMessage;
              return m;
            })
          );
        },
        onConsentRequired: ({ userMessage, error }) => {
          setErrorBanner(error);
          setMessages((prev) =>
            prev
              .filter((m) => m.id !== tempAssistantId)
              .map((m) => (m.id === tempUserId && userMessage ? userMessage : m))
          );
        },
      });
    } catch (err: any) {
      setErrorBanner(err.message || 'Failed to get a response from MindCare.');
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMessage(content);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage(content);
    }
  };

  if (loading) {
    return <div className="p-4 text-center text-secondary">Loading conversation...</div>;
  }

  if (!conversation) {
    return (
      <section className="card">
        {errorBanner && (
          <div className="alert alert-warning mb-3" role="alert">
            {errorBanner}
          </div>
        )}
        <button className="button" type="button" onClick={() => onNavigate('conversations')}>
          ← Back to conversations
        </button>
      </section>
    );
  }

  const hasConsent = Boolean(user.geminiDataSharingConsentedAt);
  const activeRole = ROLE_OPTIONS.find((r) => r.value === roleMode) || ROLE_OPTIONS[0];

  return (
    <>
      <div className="mc-row mb-3 flex-wrap">
        <div>
          <button
            className="btn btn-link link-success p-0 text-decoration-none mb-1 d-block"
            type="button"
            onClick={() => onNavigate('conversations')}
          >
            ← History
          </button>
          <h1 className="mb-0">{conversation.title}</h1>
        </div>

        <div className="d-flex align-items-center gap-2">
          {!confirmingDelete ? (
            <button
              className="danger"
              type="button"
              onClick={() => setConfirmingDelete(true)}
            >
              Delete conversation
            </button>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <button className="danger" type="button" onClick={handleDelete}>
                Confirm delete
              </button>
              <button
                className="secondary"
                type="button"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="notice warning">
        <strong>Not for emergencies:</strong> This AI is not a therapist and cannot contact emergency services. If you may be in immediate danger, contact your local emergency number or use the crisis hotlines in the footer.
      </div>

      {safetyAlert && (
        <div className="alert alert-warning border-warning-subtle" role="alert">
          {safetyAlert}
        </div>
      )}

      {errorBanner && (
        <div className="alert alert-danger" role="alert">
          {errorBanner}
        </div>
      )}

      <section className="card mc-chat-shell p-0 overflow-hidden mb-4">
        <div className="mc-chat-toolbar">
          <div className="d-flex flex-column">
            <span className="fw-semibold text-body small">MindCare AI Assistant</span>
            <span className="text-secondary small">{activeRole.description}</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="role-mode" className="small text-secondary mb-0 fw-normal">
              Mode:
            </label>
            <select
              id="role-mode"
              className="form-select form-select-sm mc-role-select"
              value={roleMode}
              onChange={(e) => setRoleMode(e.target.value as CompanionRole)}
              disabled={sending}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mc-chat-thread" aria-live="polite">
          {messages.length === 0 ? (
            <div className="mc-chat-empty">
              <article className="message assistant mt-0">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <strong>MindCare assistant</strong>
                </div>
                <div>
                  Hello {user.name.split(' ')[0]} — welcome to a quiet space to reflect. Share whatever is on your mind today, or choose one of the prompts below to get started.
                </div>
              </article>

              {hasConsent && (
                <div className="mc-starter-list mt-3">
                  <div className="small text-secondary mb-2 fw-medium">Suggested starting points:</div>
                  <div className="d-flex flex-wrap gap-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="mc-starter-chip"
                        onClick={() => submitMessage(prompt)}
                        disabled={sending}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                className={`message ${message.role === 'user' ? 'user' : 'assistant'}`}
              >
                <div className="d-flex justify-content-between align-items-center mb-1 gap-2">
                  <strong>{message.role === 'user' ? 'You' : 'MindCare assistant'}</strong>
                  {message.sentiment && (
                    <span className="badge rounded-pill text-bg-light small text-secondary">
                      Signal: {message.sentiment.label}
                    </span>
                  )}
                </div>
                <div>
                  {message.content ? (
                    message.content
                  ) : (
                    <span className="text-secondary small fst-italic">
                      Thinking compassionately...
                    </span>
                  )}
                </div>
              </article>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="mc-chat-composer">
          {!hasConsent ? (
            <div className="p-2">
              <p className="mb-3">
                AI chat requires your opt-in consent before sending messages to Google Gemini. Enable it below to start chatting right here.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleEnableGeminiConsent}
                  disabled={enablingConsent}
                >
                  {enablingConsent ? 'Enabling...' : 'Enable Gemini AI Chat'}
                </button>
                <button
                  className="secondary"
                  type="button"
                  onClick={() => onNavigate('privacy')}
                >
                  Review privacy settings
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit}>
              <label htmlFor="content" className="mt-0">
                Share what’s on your mind
              </label>
              <textarea
                id="content"
                name="content"
                maxLength={4000}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Type a message... (Press Enter to send, Shift+Enter for a new line)"
                disabled={sending}
              />
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2">
                <span className="muted small">
                  Recent turns in this conversation are sent to Gemini. Avoid sharing sensitive identifying details.
                </span>
                <button type="submit" disabled={sending || !content.trim()}>
                  {sending ? 'Sending...' : 'Send message'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
};
