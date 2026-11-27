import React, { useEffect, useState } from 'react';
import { api, ConversationSummary } from '../api';

interface ConversationsListProps {
  onNavigate: (view: string, param?: string) => void;
  setStatusMessage: (msg: string) => void;
}

export const ConversationsList: React.FC<ConversationsListProps> = ({
  onNavigate,
  setStatusMessage,
}) => {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConversations = async () => {
    try {
      const res = await api.getConversations();
      setConversations(res.conversations);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not load conversations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const handleCreateNew = async () => {
    if (creating) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const nowStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const res = await api.createConversation(`Reflection ${nowStr}`);
      onNavigate('chat', res.conversation.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not start conversation.');
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
      setConfirmDeleteId(null);
      setStatusMessage('Conversation deleted.');
      await loadConversations();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not delete conversation.');
    }
  };

  if (loading) {
    return <div className="p-4 text-center text-secondary">Loading conversation history...</div>;
  }

  return (
    <>
      <div className="mc-row mb-3">
        <div>
          <h1>Conversation history</h1>
          <p className="muted">Only you can access your conversations.</p>
        </div>
        <button type="button" onClick={handleCreateNew} disabled={creating}>
          {creating ? 'Starting...' : 'New conversation'}
        </button>
      </div>

      {errorMsg && (
        <div className="alert alert-danger mb-3" role="alert">
          {errorMsg}
        </div>
      )}

      <section className="card">
        {conversations.length > 0 ? (
          conversations.map((conv) => (
            <div key={conv.id} className="mc-row">
              <div
                style={{ cursor: 'pointer', flex: 1 }}
                onClick={() => onNavigate('chat', conv.id)}
              >
                <strong>{conv.title}</strong>
                <div className="muted small">
                  {conv.messagesCount} {conv.messagesCount === 1 ? 'message' : 'messages'} ·{' '}
                  {new Date(conv.lastMessageAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              {confirmDeleteId === conv.id ? (
                <div className="d-flex align-items-center gap-2">
                  <button
                    className="danger"
                    type="button"
                    onClick={(e) => handleDelete(conv.id, e)}
                  >
                    Confirm
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className="danger"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDeleteId(conv.id);
                  }}
                >
                  Delete
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="text-center py-3">
            <p className="muted mb-3">No conversations yet.</p>
            <button type="button" onClick={handleCreateNew} disabled={creating}>
              {creating ? 'Starting...' : 'Start your first conversation'}
            </button>
          </div>
        )}
      </section>
    </>
  );
};
