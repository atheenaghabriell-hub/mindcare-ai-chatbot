import React, { useEffect, useState } from 'react';
import { api, User } from './api';
import { Dashboard } from './components/Dashboard';
import { ConversationsList } from './components/ConversationsList';
import { ChatRoom } from './components/ChatRoom';
import { PrivacySettings } from './components/PrivacySettings';
import { AdminAnalytics } from './components/AdminAnalytics';
import { AdminSafetyReviews } from './components/AdminSafetyReviews';
import { Login } from './components/Login';
import { Register } from './components/Register';
import { EmergencyResourcesModal } from './components/EmergencyResourcesModal';

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  useEffect(() => {
    // Check session on mount
    api.getMe()
      .then((res) => {
        if (res.user) {
          setCurrentUser(res.user);
          setActiveView('dashboard');
        } else {
          setActiveView('login');
        }
      })
      .catch(() => {
        setActiveView('login');
      })
      .finally(() => {
        setInitializing(false);
      });
  }, []);

  const handleNavigate = (view: string, param?: string) => {
    if (view === 'chat' && param) {
      setChatConvId(param);
    }
    setActiveView(view);
    setStatusMessage(null);
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    setActiveView('login');
    setStatusMessage('You have been signed out.');
  };

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    if (user.isAdmin) {
      setActiveView('admin-analytics');
    } else {
      setActiveView('dashboard');
    }
  };

  if (initializing) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100 text-secondary">
        Loading MindCare...
      </div>
    );
  }

  return (
    <>
      <header className="mc-navbar">
        <nav className="navbar navbar-expand-lg" aria-label="Main navigation">
          <div className="container">
            <button
              className="navbar-brand mc-brand btn btn-link p-0 text-decoration-none"
              onClick={() => handleNavigate(currentUser ? 'dashboard' : 'login')}
            >
              MindCare
            </button>
            <div className="navbar-nav ms-auto flex-row align-items-center gap-3">
              {currentUser ? (
                <>
                  <button
                    className={`nav-link btn btn-link p-0 text-decoration-none ${
                      activeView === 'dashboard' ? 'fw-bold text-success' : ''
                    }`}
                    onClick={() => handleNavigate('dashboard')}
                  >
                    Dashboard
                  </button>
                  <button
                    className={`nav-link btn btn-link p-0 text-decoration-none ${
                      activeView === 'conversations' ? 'fw-bold text-success' : ''
                    }`}
                    onClick={() => handleNavigate('conversations')}
                  >
                    Conversations
                  </button>
                  <button
                    className={`nav-link btn btn-link p-0 text-decoration-none ${
                      activeView === 'privacy' ? 'fw-bold text-success' : ''
                    }`}
                    onClick={() => handleNavigate('privacy')}
                  >
                    Privacy
                  </button>
                  {currentUser.isAdmin && (
                    <>
                      <button
                        className={`nav-link btn btn-link p-0 text-decoration-none ${
                          activeView === 'admin-analytics' ? 'fw-bold text-success' : ''
                        }`}
                        onClick={() => handleNavigate('admin-analytics')}
                      >
                        Admin metrics
                      </button>
                      <button
                        className={`nav-link btn btn-link p-0 text-decoration-none ${
                          activeView === 'admin-safety-reviews' ? 'fw-bold text-success' : ''
                        }`}
                        onClick={() => handleNavigate('admin-safety-reviews')}
                      >
                        Safety reviews
                      </button>
                    </>
                  )}
                  <button
                    className="btn btn-outline-success btn-sm ms-2"
                    type="button"
                    onClick={handleLogout}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <button
                    className={`nav-link btn btn-link p-0 text-decoration-none ${
                      activeView === 'login' ? 'fw-bold text-success' : ''
                    }`}
                    onClick={() => handleNavigate('login')}
                  >
                    Sign in
                  </button>
                  <button
                    className={`nav-link btn btn-link p-0 text-decoration-none ${
                      activeView === 'register' ? 'fw-bold text-success' : ''
                    }`}
                    onClick={() => handleNavigate('register')}
                  >
                    Create account
                  </button>
                </>
              )}
            </div>
          </div>
        </nav>
      </header>

      <main className="container mc-main">
        {statusMessage && (
          <div className="alert alert-success alert-dismissible fade show" role="status">
            {statusMessage}
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={() => setStatusMessage(null)}
            ></button>
          </div>
        )}

        {activeView === 'dashboard' && currentUser && (
          <Dashboard
            user={currentUser}
            onNavigate={handleNavigate}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeView === 'conversations' && currentUser && (
          <ConversationsList
            onNavigate={handleNavigate}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeView === 'chat' && currentUser && chatConvId && (
          <ChatRoom
            conversationId={chatConvId}
            user={currentUser}
            onUserUpdated={setCurrentUser}
            onNavigate={handleNavigate}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeView === 'privacy' && currentUser && (
          <PrivacySettings
            user={currentUser}
            onUserUpdated={setCurrentUser}
            onLogout={handleLogout}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeView === 'admin-analytics' && currentUser && (
          <AdminAnalytics onNavigate={handleNavigate} />
        )}

        {activeView === 'admin-safety-reviews' && currentUser && (
          <AdminSafetyReviews onNavigate={handleNavigate} />
        )}

        {activeView === 'login' && (
          <Login
            onLoginSuccess={handleLoginSuccess}
            onNavigate={handleNavigate}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeView === 'register' && (
          <Register
            onRegisterSuccess={handleLoginSuccess}
            onNavigate={handleNavigate}
            setStatusMessage={setStatusMessage}
          />
        )}
      </main>

      <footer className="mc-footer">
        <div className="container">
          <div className="mc-footer-safety">
            <div className="mc-footer-safety-text">
              <strong>Need immediate support or in crisis?</strong>
              <span>
                MindCare is an educational wellbeing prototype, not a therapist or emergency service.
              </span>
            </div>
            <button
              type="button"
              className="mc-emergency-btn"
              onClick={() => setEmergencyModalOpen(true)}
            >
              Emergency Mental Health Resources &amp; Crisis Hotlines
            </button>
          </div>
        </div>
      </footer>

      <EmergencyResourcesModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
      />
    </>
  );
};

export default App;
