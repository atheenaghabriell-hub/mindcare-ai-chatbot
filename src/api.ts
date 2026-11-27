export interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  geminiDataSharingConsentedAt: string | null;
  contextMemoryEnabled: boolean;
  crisisReviewConsentedAt: string | null;
}

export interface ConversationSummary {
  id: string;
  title: string;
  lastMessageAt: string;
  messagesCount: number;
}

export type CompanionRole = 'supportive' | 'reflection' | 'grounding';

export interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  sentiment?: {
    label: 'positive' | 'negative' | 'neutral';
    score: number;
  } | null;
}

export interface DashboardData {
  conversationCount: number;
  moodCount: number;
  totalRecentMessages: number;
  recentConversations: ConversationSummary[];
  moods: Array<{
    id: string;
    userId: string;
    mood: 'very_low' | 'low' | 'neutral' | 'good' | 'very_good';
    intensity: number | null;
    recordedAt: string;
  }>;
  moodChartData: {
    labels: string[];
    intensities: number[];
    moods: string[];
  };
  reflectionInsight: string;
}

export interface AdminAnalyticsData {
  userCount: number;
  conversationCount: number;
  messageCount: number;
  moodLogCount: number;
  crisisEventsLast30Days: number;
  aiRequestsLast30Days: number;
  aiFailuresLast30Days: number;
}

export interface SafetyReviewItem {
  id: string;
  caseHash: string;
  detectedAt: string;
  expiresAt: string;
}

const TOKEN_KEY = 'mindcare_auth_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(endpoint, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data as T;
}

export const api = {
  getToken,
  setToken,
  request,

  // Auth
  async login(email: string, password: string, adminOnly = false) {
    const data = await request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, adminOnly }),
    });
    setToken(data.token);
    return data;
  },

  async register(name: string, email: string, password: string, privacy_acknowledged: boolean) {
    const data = await request<{ token: string; user: User; message: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, privacy_acknowledged }),
    });
    setToken(data.token);
    return data;
  },

  async getMe() {
    return request<{ user: User | null }>('/api/auth/me');
  },

  async logout() {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } catch {}
    setToken(null);
  },

  // Dashboard
  async getDashboard() {
    return request<DashboardData>('/api/dashboard');
  },

  // Moods
  async logMood(mood: string, intensity?: number | null) {
    return request<{ status: string }>('/api/moods', {
      method: 'POST',
      body: JSON.stringify({
        mood,
        intensity: intensity ?? null,
        recorded_at: new Date().toISOString(),
      }),
    });
  },

  // Conversations
  async getConversations() {
    return request<{ conversations: ConversationSummary[] }>('/api/conversations');
  },

  async createConversation(title?: string) {
    return request<{ conversation: { id: string; title: string } }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  async getConversation(id: string) {
    return request<{
      conversation: { id: string; title: string; createdAt: string; lastMessageAt: string };
      messages: MessageItem[];
    }>(`/api/conversations/${id}`);
  },

  async deleteConversation(id: string) {
    return request<{ status: string }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    });
  },

  async sendMessage(conversationId: string, content: string, roleMode?: CompanionRole) {
    return request<{
      userMessage: MessageItem;
      assistantMessage?: MessageItem;
      crisisDetected?: boolean;
      consentRequired?: boolean;
      status?: string;
      error?: string;
      updatedTitle?: string | null;
    }>(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, roleMode }),
    });
  },

  async sendMessageStream(
    conversationId: string,
    content: string,
    roleMode: CompanionRole,
    callbacks: {
      onUserMessage?: (userMessage: MessageItem) => void;
      onChunk?: (text: string) => void;
      onDone?: (payload: { assistantMessage: MessageItem; updatedTitle?: string | null }) => void;
      onCrisis?: (payload: {
        userMessage: MessageItem;
        assistantMessage: MessageItem;
        status: string;
      }) => void;
      onConsentRequired?: (payload: { userMessage?: MessageItem; error: string }) => void;
    }
  ): Promise<void> {
    const token = getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`/api/conversations/${conversationId}/messages/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content, roleMode }),
    });

    const contentType = res.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({}));
      if (data.crisisDetected && data.assistantMessage) {
        callbacks.onCrisis?.({
          userMessage: data.userMessage,
          assistantMessage: data.assistantMessage,
          status: data.status || 'Support information is available below.',
        });
        return;
      }
      if (data.consentRequired) {
        callbacks.onConsentRequired?.({
          userMessage: data.userMessage,
          error: data.error || 'Privacy consent is required for AI chat.',
        });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send message');
      }
      return;
    }

    if (!res.ok || !res.body) {
      throw new Error('Failed to connect to the chat stream.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundaryIndex = buffer.indexOf('\n\n');
      while (boundaryIndex !== -1) {
        const rawEvent = buffer.slice(0, boundaryIndex);
        buffer = buffer.slice(boundaryIndex + 2);
        boundaryIndex = buffer.indexOf('\n\n');

        let eventName = 'message';
        let dataLine = '';
        for (const line of rawEvent.split('\n')) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLine += line.slice(5).trim();
          }
        }

        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);

        if (eventName === 'user_message' && parsed.userMessage) {
          callbacks.onUserMessage?.(parsed.userMessage);
        } else if (eventName === 'chunk' && typeof parsed.text === 'string') {
          callbacks.onChunk?.(parsed.text);
        } else if (eventName === 'done' && parsed.assistantMessage) {
          callbacks.onDone?.(parsed);
        } else if (eventName === 'error') {
          throw new Error(parsed.error || 'Gemini failed to respond.');
        }
      }
    }
  },

  // Privacy
  async getPrivacy() {
    return request<{
      geminiConfigured: boolean;
      geminiConsent: boolean;
      contextMemoryEnabled: boolean;
      crisisReviewConsent: boolean;
    }>('/api/user/privacy');
  },

  async updatePrivacy(settings: {
    gemini_consent: boolean;
    context_memory_enabled: boolean;
    crisis_review_consent: boolean;
  }) {
    return request<{ status: string; user: any }>('/api/user/privacy', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  async deleteAccount(password: string) {
    return request<{ status: string }>('/api/user/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
  },

  // Admin
  async getAdminAnalytics() {
    return request<AdminAnalyticsData>('/api/admin/analytics');
  },

  async getSafetyReviews() {
    return request<{ events: SafetyReviewItem[] }>('/api/admin/safety-reviews');
  },
};
