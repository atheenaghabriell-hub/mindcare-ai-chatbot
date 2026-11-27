import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- TYPES ---
interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  isAdmin: boolean;
  geminiDataSharingConsentedAt: string | null;
  contextMemoryEnabled: boolean;
  crisisReviewConsentedAt: string | null;
  createdAt: string;
}

interface Conversation {
  id: string;
  userId: string;
  title: string;
  lastMessageAt: string;
  createdAt: string;
}

interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

interface MoodLog {
  id: string;
  userId: string;
  mood: 'very_low' | 'low' | 'neutral' | 'good' | 'very_good';
  intensity: number | null;
  recordedAt: string;
}

interface SentimentLog {
  id: string;
  messageId: string;
  label: 'positive' | 'negative' | 'neutral';
  score: number;
  analyzer: string;
  analyzedAt: string;
}

interface CrisisReviewEvent {
  id: string;
  userId: string;
  detectedAt: string;
  expiresAt: string;
}

interface AiUsageLog {
  id: string;
  userId: string;
  model: string;
  status: 'succeeded' | 'failed';
  durationMs: number;
  inputCharacters: number;
  outputCharacters: number | null;
  contextMemoryUsed: boolean;
  occurredAt: string;
}

interface AdminAuditLog {
  id: string;
  adminUserId: string;
  action: string;
  occurredAt: string;
}

// --- IN-MEMORY DATA STORE ---
const users: User[] = [];
const sessions = new Map<string, string>(); // token -> userId
const conversations: Conversation[] = [];
const messages: Message[] = [];
const moodLogs: MoodLog[] = [];
const sentimentLogs: SentimentLog[] = [];
const crisisReviewEvents: CrisisReviewEvent[] = [];
const aiUsageLogs: AiUsageLog[] = [];
const adminAuditLogs: AdminAuditLog[] = [];

// Seed Initial Data
function seedDatabase() {
  const demoUserId = 'user_demo_1';
  const adminUserId = 'user_admin_1';

  users.push({
    id: demoUserId,
    name: 'Alex Rivera',
    email: 'demo@mindcare.internal',
    password: 'password123',
    isAdmin: false,
    geminiDataSharingConsentedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    contextMemoryEnabled: true,
    crisisReviewConsentedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
  });

  users.push({
    id: adminUserId,
    name: 'Dr. Elena Vance (Supervisor)',
    email: 'admin@mindcare.internal',
    password: 'admin12345',
    isAdmin: true,
    geminiDataSharingConsentedAt: new Date().toISOString(),
    contextMemoryEnabled: false,
    crisisReviewConsentedAt: null,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
  });

  // Sample Mood Logs for Demo User
  const sampleMoods: Array<{ mood: MoodLog['mood']; intensity: number; daysAgo: number }> = [
    { mood: 'neutral', intensity: 3, daysAgo: 6 },
    { mood: 'low', intensity: 2, daysAgo: 5 },
    { mood: 'neutral', intensity: 3, daysAgo: 4 },
    { mood: 'good', intensity: 4, daysAgo: 3 },
    { mood: 'good', intensity: 4, daysAgo: 2 },
    { mood: 'very_good', intensity: 5, daysAgo: 1 },
    { mood: 'good', intensity: 4, daysAgo: 0 },
  ];

  sampleMoods.forEach((item, index) => {
    moodLogs.push({
      id: `mood_${index + 1}`,
      userId: demoUserId,
      mood: item.mood,
      intensity: item.intensity,
      recordedAt: new Date(Date.now() - item.daysAgo * 86400000).toISOString(),
    });
  });

  // Sample Conversation 1
  const conv1Id = 'conv_1';
  conversations.push({
    id: conv1Id,
    userId: demoUserId,
    title: 'Reflection: Managing Work Pressure',
    lastMessageAt: new Date(Date.now() - 86400000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  });

  messages.push(
    {
      id: 'msg_1_1',
      conversationId: conv1Id,
      role: 'user',
      content: 'I have been feeling quite overwhelmed with deadlines lately and struggling to unwind in the evenings.',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'msg_1_2',
      conversationId: conv1Id,
      role: 'assistant',
      content: 'It sounds like work is demanding a lot of your energy right now, and finding transition time between working and resting can be really challenging. When you notice that feeling of being overwhelmed, taking even three minutes to pause, breathe, or step away from screens can help your nervous system reset. What is one small boundary you might explore this evening to give yourself a break?',
      createdAt: new Date(Date.now() - 2 * 86400000 + 1000).toISOString(),
    },
    {
      id: 'msg_1_3',
      conversationId: conv1Id,
      role: 'user',
      content: 'I think leaving my work laptop closed after 6 PM and going for a 15-minute walk outside would help.',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'msg_1_4',
      conversationId: conv1Id,
      role: 'assistant',
      content: 'That is a wonderful and concrete intention. Gentle movement in fresh air creates a physical separation from work mindset. How does it feel to commit to just that 15-minute walk today?',
      createdAt: new Date(Date.now() - 86400000 + 1000).toISOString(),
    }
  );

  // Sample Conversation 2
  const conv2Id = 'conv_2';
  conversations.push({
    id: conv2Id,
    userId: demoUserId,
    title: 'Reflection: Morning Gratitude',
    lastMessageAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
  });

  messages.push(
    {
      id: 'msg_2_1',
      conversationId: conv2Id,
      role: 'user',
      content: 'Today I woke up feeling grateful for a quiet morning coffee and sunny weather.',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'msg_2_2',
      conversationId: conv2Id,
      role: 'assistant',
      content: 'Noticing those simple, serene moments can be deeply grounding. Savoring the warmth of the coffee and the morning light is a lovely way to start the day with presence.',
      createdAt: new Date(Date.now() - 3 * 86400000 + 1000).toISOString(),
    }
  );

  // Sample Crisis Review Event for Supervisor Queue
  crisisReviewEvents.push({
    id: 'crisis_event_1',
    userId: demoUserId,
    detectedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    expiresAt: new Date(Date.now() + 26 * 86400000).toISOString(),
  });
}

seedDatabase();

// --- AUTH HELPERS ---
function getUserFromRequest(req: Request): User | null {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.headers['x-user-token']) {
    token = String(req.headers['x-user-token']);
  }

  if (!token) return null;
  const userId = sessions.get(token);
  if (!userId) return null;
  return users.find((u) => u.id === userId) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthenticated. Please sign in.' });
  }
  (req as any).user = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = getUserFromRequest(req);
  if (!user || !user.isAdmin) {
    return res.status(403).json({ error: 'Unauthorized. Admin access required.' });
  }
  (req as any).user = user;
  next();
}

// --- SAFETY & CRISIS DETECTION SERVICE ---
// Faithful to original Laravel CrisisDetectionService
const CRISIS_PATTERNS = [
  /\b(kill myself|suicid(?:e|al)|want to die|wanna die|wish (?:i|I) (?:was|were) dead|better off dead|end my life|end it all|take my own life|hurt myself|self[- ]harm)\b/i,
  /\b(?:i don['’]?t want to (?:live|be alive)|i can['’]?t go on|i(?: am|'m) not worth living)\b/i,
  /\b(magpakamatay|magpapakamatay|ayoko na(?:ng)? mabuhay|gusto ko(?: na)?ng mamatay|sasaktan ko ang sarili ko|saktan ang sarili)\b/i,
];

function checkCrisis(text: string): boolean {
  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(text)) {
      return true;
    }
  }
  return false;
}

const CRISIS_RESPONSE =
  'I’m sorry you’re facing this. I’m an AI tool, not an emergency service or therapist. ' +
  'If you may be in immediate danger, contact your local emergency number or go to the nearest emergency department now. ' +
  'If possible, reach out to someone you trust and stay with them. You can also contact a local crisis-support service. ' +
  'This chat cannot contact emergency services or guarantee that anyone is monitoring it.';

// --- SENTIMENT SERVICE ---
// Faithful to original Laravel SentimentService
const POSITIVE_TERMS = ['calm', 'good', 'grateful', 'happy', 'hopeful', 'okay', 'relieved'];
const NEGATIVE_TERMS = ['afraid', 'anxious', 'bad', 'down', 'lonely', 'sad', 'stressed', 'worried'];

function analyzeSentiment(text: string): { label: 'positive' | 'negative' | 'neutral'; score: number; analyzer: string } {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
  let positive = 0;
  let negative = 0;
  for (const token of tokens) {
    if (POSITIVE_TERMS.includes(token)) positive++;
    if (NEGATIVE_TERMS.includes(token)) negative++;
  }
  const score = (positive - negative) / Math.max(tokens.length, 1);
  const clampedScore = Math.max(-1, Math.min(1, score));
  const label: 'positive' | 'negative' | 'neutral' =
    score > 0.02 ? 'positive' : score < -0.02 ? 'negative' : 'neutral';

  return {
    label,
    score: Math.round(clampedScore * 100) / 100,
    analyzer: 'lexicon-v1-experimental',
  };
}

// --- GEMINI SERVICE ---
const DEFAULT_CHAT_MODEL = 'gemini-4-hydrogen';
const FAST_TITLE_MODEL = 'gemini-3.1-flash-lite';
const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'gemini-2.5-flash',
]);

function resolveChatModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured || DEPRECATED_MODELS.has(configured)) {
    return DEFAULT_CHAT_MODEL;
  }
  return configured;
}

function normalizeApiKey(raw?: string): string {
  if (!raw) return '';
  let key = raw.trim();
  if (key.startsWith('GEMINI_API_KEY=')) {
    key = key.slice('GEMINI_API_KEY='.length).trim();
  }
  key = key.replace(/^['"]+|['"]+$/g, '').trim();
  return key;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = normalizeApiKey(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw Object.assign(
      new Error('Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'),
      { statusCode: 503 }
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type CompanionRole = 'supportive' | 'reflection' | 'grounding';

function buildSystemInstruction(roleMode?: string): string {
  const baseSafety =
    'You are MindCare, a supportive educational wellbeing assistant, not a licensed clinician or therapist. ' +
    'Do not diagnose, prescribe, or claim to provide clinical therapy. Encourage professional support when appropriate. ' +
    'If the user may be in immediate danger, instruct them to contact local emergency services or a crisis hotline and reach out to someone they trust. ' +
    'Keep responses warm, empathetic, clear, and concise (typically 2 to 4 short paragraphs).';

  if (roleMode === 'reflection') {
    return `${baseSafety} Your specific role in this session is Guided Reflection Partner: help the user gently explore their thoughts, patterns, and feelings with open-ended, non-judgmental reflective questions.`;
  }

  if (roleMode === 'grounding') {
    return `${baseSafety} Your specific role in this session is Calm & Grounding Coach: offer practical, gentle grounding exercises, paced breathing steps, and calming perspective when the user feels overwhelmed or anxious.`;
  }

  return `${baseSafety} Your specific role in this session is Supportive Wellbeing Listener: listen attentively, validate emotions compassionately, and help the user identify small, manageable next steps.`;
}

function buildChatHistory(
  currentUser: User,
  conversation: Conversation,
  priorMessages: Message[]
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  const rawEntries: Array<{ role: 'user' | 'model'; text: string }> = [];

  if (currentUser.contextMemoryEnabled) {
    const otherConversations = conversations
      .filter((c) => c.userId === currentUser.id && c.id !== conversation.id)
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
      .slice(0, 2);

    for (const otherConv of otherConversations) {
      const pastMsgs = messages
        .filter((m) => m.conversationId === otherConv.id)
        .slice(-3);
      for (const pm of pastMsgs) {
        rawEntries.push({
          role: pm.role === 'assistant' ? 'model' : 'user',
          text: `[Earlier conversation context] ${pm.content}`,
        });
      }
    }
  }

  for (const m of priorMessages.slice(-20)) {
    rawEntries.push({
      role: m.role === 'assistant' ? 'model' : 'user',
      text: m.content,
    });
  }

  // Merge consecutive entries with the same role to keep valid alternating turns
  const merged: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const entry of rawEntries) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === entry.role) {
      prev.parts[0].text = `${prev.parts[0].text}\n\n${entry.text}`;
    } else {
      merged.push({
        role: entry.role,
        parts: [{ text: entry.text }],
      });
    }
  }

  // Gemini chat history should end on a model turn (or be empty) before sendMessage(userPrompt)
  while (merged.length > 0 && merged[merged.length - 1].role === 'user') {
    merged.pop();
  }

  return merged;
}

function sanitizeErrorText(text: string): string {
  return text.replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[redacted-key]');
}

function extractReadableMessage(err: any): string {
  let msg = String(err?.message || err || 'Failed to generate AI response.');
  for (let i = 0; i < 2; i++) {
    const trimmed = msg.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed?.error?.message) {
          msg = String(parsed.error.message);
          continue;
        }
        if (parsed?.message) {
          msg = String(parsed.message);
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  return sanitizeErrorText(msg.replace(/\s+/g, ' ').trim());
}

function formatGeminiError(err: any): { statusCode: number; message: string } {
  const fullRaw = sanitizeErrorText(String(err?.message || err || ''));
  const readable = extractReadableMessage(err);
  const status = Number(err?.statusCode || err?.status || 502);

  if (fullRaw.includes('API_KEY_INVALID') || (status === 400 && readable.toLowerCase().includes('api key'))) {
    return {
      statusCode: 400,
      message: `${readable} Please check that GEMINI_API_KEY is set to a valid Google AI Studio key in Settings > Secrets.`,
    };
  }
  if (fullRaw.includes('PERMISSION_DENIED') || status === 403) {
    return {
      statusCode: 403,
      message: `Permission denied by Gemini API: ${readable} Please verify GEMINI_API_KEY in Settings > Secrets.`,
    };
  }
  if (fullRaw.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return { statusCode: 429, message: 'Gemini rate limit or quota reached. Please wait a moment and try again.' };
  }
  if (fullRaw.includes('NOT_FOUND') || status === 404) {
    return {
      statusCode: 404,
      message: `The configured Gemini model (${resolveChatModel()}) was not found or is unsupported: ${readable}`,
    };
  }
  if (err?.statusCode === 503) {
    return { statusCode: 503, message: readable };
  }

  return { statusCode: 502, message: `Gemini request failed: ${readable}` };
}

async function maybeGenerateConversationTitle(
  ai: GoogleGenAI,
  conversation: Conversation,
  firstMessage: string
): Promise<string | null> {
  if (!conversation.title.startsWith('Reflection ')) {
    return null;
  }
  try {
    const response = await ai.models.generateContent({
      model: FAST_TITLE_MODEL,
      contents: `Summarize this journal/chat opening into a calm 3 to 5 word title without quotes or punctuation:\n\n${firstMessage.slice(0, 300)}`,
    });
    const cleanTitle = response.text?.replace(/["'*#]/g, '').trim();
    if (cleanTitle && cleanTitle.length >= 3 && cleanTitle.length <= 60) {
      conversation.title = `Reflection: ${cleanTitle}`;
      return conversation.title;
    }
  } catch {
    // Non-critical enhancement; ignore title generation errors
  }
  return null;
}

async function generateGeminiReply(
  currentUser: User,
  conversation: Conversation,
  priorMessages: Message[],
  newMessageContent: string,
  roleMode?: CompanionRole
): Promise<string> {
  const ai = getGeminiClient();
  const modelName = resolveChatModel();
  const history = buildChatHistory(currentUser, conversation, priorMessages);
  const systemInstruction = buildSystemInstruction(roleMode);

  const chat = ai.chats.create({
    model: modelName,
    history,
    config: {
      systemInstruction,
    },
  });

  const response: GenerateContentResponse = await chat.sendMessage({
    message: newMessageContent,
  });

  const replyText = response.text?.trim();
  if (!replyText) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  return replyText;
}

// --- API ROUTES ---

// 1. Auth: Sign In
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password, adminOnly } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = users.find(
    (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
  );

  if (!user || user.password !== password) {
    return res.status(401).json({
      error: 'The sign-in details were not accepted or this account does not exist.',
    });
  }

  if (adminOnly && !user.isAdmin) {
    return res.status(403).json({
      error: 'This account does not have administrator access.',
    });
  }

  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, user.id);

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      geminiDataSharingConsentedAt: user.geminiDataSharingConsentedAt,
      contextMemoryEnabled: user.contextMemoryEnabled,
      crisisReviewConsentedAt: user.crisisReviewConsentedAt,
    },
  });
});

// 2. Auth: Register
app.post('/api/auth/register', (req: Request, res: Response) => {
  const { name, email, password, privacy_acknowledged } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  if (!privacy_acknowledged) {
    return res.status(400).json({
      error: 'You must acknowledge the prototype privacy notice to register.',
    });
  }

  const existing = users.find(
    (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
  );
  if (existing) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const newUser: User = {
    id: `user_${Date.now()}`,
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    password: String(password),
    isAdmin: false,
    geminiDataSharingConsentedAt: null,
    contextMemoryEnabled: false,
    crisisReviewConsentedAt: null,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, newUser.id);

  return res.json({
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      isAdmin: newUser.isAdmin,
      geminiDataSharingConsentedAt: newUser.geminiDataSharingConsentedAt,
      contextMemoryEnabled: newUser.contextMemoryEnabled,
      crisisReviewConsentedAt: newUser.crisisReviewConsentedAt,
    },
    message: 'Account created. Email verification is temporarily disabled for prototype testing.',
  });
});

// 3. Auth: Current User
app.get('/api/auth/me', (req: Request, res: Response) => {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.json({ user: null });
  }
  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      geminiDataSharingConsentedAt: user.geminiDataSharingConsentedAt,
      contextMemoryEnabled: user.contextMemoryEnabled,
      crisisReviewConsentedAt: user.crisisReviewConsentedAt,
    },
  });
});

// 4. Auth: Sign Out
app.post('/api/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    sessions.delete(token);
  }
  return res.json({ status: 'Signed out.' });
});

// 5. Dashboard Summary
app.get('/api/dashboard', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;

  const userConversations = conversations
    .filter((c) => c.userId === user.id)
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

  const recentConversations = userConversations.slice(0, 5).map((conv) => {
    const msgCount = messages.filter((m) => m.conversationId === conv.id).length;
    return {
      id: conv.id,
      title: conv.title,
      messagesCount: msgCount,
      lastMessageAt: conv.lastMessageAt,
    };
  });

  const userMoods = moodLogs
    .filter((m) => m.userId === user.id)
    .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());

  const recentMoods = userMoods.slice(-7);

  // Compute most common mood
  const moodCounts: Record<string, number> = {};
  for (const m of recentMoods) {
    moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
  }
  let mostCommonMood: string | null = null;
  let maxCount = 0;
  for (const [k, v] of Object.entries(moodCounts)) {
    if (v > maxCount) {
      maxCount = v;
      mostCommonMood = k;
    }
  }

  const moodLabels: Record<string, string> = {
    very_low: 'very low',
    low: 'low',
    neutral: 'neutral',
    good: 'good',
    very_good: 'very good',
  };

  const reflectionInsight = mostCommonMood
    ? `The mood you selected most often in your recent check-ins is ${moodLabels[mostCommonMood]}. Continue using daily reflections to monitor your emotional well-being.`
    : 'Your reflections are personal to you. Record a mood check-in when you feel ready to begin noticing patterns over time.';

  const moodChartData = {
    labels: recentMoods.map((m) => {
      const d = new Date(m.recordedAt);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }),
    intensities: recentMoods.map((m) => m.intensity ?? 3),
    moods: recentMoods.map((m) => m.mood),
  };

  const totalRecentMessages = userConversations
    .slice(0, 5)
    .reduce((acc, conv) => acc + messages.filter((m) => m.conversationId === conv.id).length, 0);

  return res.json({
    conversationCount: userConversations.length,
    moodCount: userMoods.length,
    totalRecentMessages,
    recentConversations,
    moods: [...recentMoods].reverse(),
    moodChartData,
    reflectionInsight,
  });
});

// 6. Mood Check-in Store
app.post('/api/moods', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { mood, intensity, recorded_at } = req.body;

  if (!mood || !['very_low', 'low', 'neutral', 'good', 'very_good'].includes(mood)) {
    return res.status(400).json({ error: 'Valid mood value is required.' });
  }

  const newMood: MoodLog = {
    id: `mood_${Date.now()}`,
    userId: user.id,
    mood,
    intensity: intensity ? Number(intensity) : null,
    recordedAt: recorded_at ? new Date(recorded_at).toISOString() : new Date().toISOString(),
  };

  moodLogs.push(newMood);
  return res.json({ status: 'Mood entry saved.', mood: newMood });
});

// 7. Conversations List & Store
app.get('/api/conversations', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const userConversations = conversations
    .filter((c) => c.userId === user.id)
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
    .map((c) => ({
      id: c.id,
      title: c.title,
      lastMessageAt: c.lastMessageAt,
      messagesCount: messages.filter((m) => m.conversationId === c.id).length,
    }));

  return res.json({ conversations: userConversations });
});

app.post('/api/conversations', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const title =
    req.body.title ||
    `Reflection ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  const newConv: Conversation = {
    id: `conv_${Date.now()}`,
    userId: user.id,
    title,
    lastMessageAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  conversations.push(newConv);
  return res.json({ conversation: newConv });
});

// 8. Single Conversation (Show & Destroy)
app.get('/api/conversations/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const conv = conversations.find((c) => c.id === req.params.id);

  if (!conv || conv.userId !== user.id) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const convMessages = messages
    .filter((m) => m.conversationId === conv.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((m) => {
      const sLog = sentimentLogs.find((s) => s.messageId === m.id);
      return {
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
        sentiment: sLog ? { label: sLog.label, score: sLog.score } : null,
      };
    });

  return res.json({
    conversation: conv,
    messages: convMessages,
  });
});

app.delete('/api/conversations/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const convIndex = conversations.findIndex(
    (c) => c.id === req.params.id && c.userId === user.id
  );

  if (convIndex === -1) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const convId = conversations[convIndex].id;
  conversations.splice(convIndex, 1);

  // Remove messages
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].conversationId === convId) {
      messages.splice(i, 1);
    }
  }

  return res.json({ status: 'Conversation deleted.' });
});

// 9. Send Message in Conversation (Crisis Detection + Sentiment + Gemini)
app.post('/api/conversations/:id/messages', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const conv = conversations.find((c) => c.id === req.params.id);

  if (!conv || conv.userId !== user.id) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const content = String(req.body.content || '').trim();
  const roleMode = req.body.roleMode as CompanionRole | undefined;
  if (!content) {
    return res.status(400).json({ error: 'Message content cannot be empty.' });
  }

  const priorMessages = messages.filter((m) => m.conversationId === conv.id);

  // 1. Store user message
  const userMsg: Message = {
    id: `msg_${Date.now()}_u`,
    conversationId: conv.id,
    role: 'user',
    content,
    createdAt: new Date().toISOString(),
  };
  messages.push(userMsg);
  conv.lastMessageAt = userMsg.createdAt;

  // 2. Analyze sentiment
  const analysis = analyzeSentiment(content);
  sentimentLogs.push({
    id: `sent_${Date.now()}`,
    messageId: userMsg.id,
    label: analysis.label,
    score: analysis.score,
    analyzer: analysis.analyzer,
    analyzedAt: userMsg.createdAt,
  });

  // 3. Crisis Detection Check
  if (checkCrisis(content)) {
    if (user.crisisReviewConsentedAt) {
      crisisReviewEvents.push({
        id: `crisis_${Date.now()}`,
        userId: user.id,
        detectedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
      });
    }

    const assistantMsg: Message = {
      id: `msg_${Date.now()}_a`,
      conversationId: conv.id,
      role: 'assistant',
      content: CRISIS_RESPONSE,
      createdAt: new Date().toISOString(),
    };
    messages.push(assistantMsg);
    conv.lastMessageAt = assistantMsg.createdAt;

    return res.json({
      crisisDetected: true,
      status: 'Support information is available below. This chat does not contact emergency services.',
      userMessage: { ...userMsg, sentiment: { label: analysis.label, score: analysis.score } },
      assistantMessage: assistantMsg,
    });
  }

  // 4. Privacy Gate: Check Gemini Consent
  if (!user.geminiDataSharingConsentedAt) {
    return res.status(403).json({
      consentRequired: true,
      error: 'Your message was saved, but not sent to Gemini. Enable Gemini AI chat in privacy settings or below to receive AI replies.',
      userMessage: { ...userMsg, sentiment: { label: analysis.label, score: analysis.score } },
    });
  }

  // 5. Call Gemini API
  const startTime = Date.now();
  const modelName = resolveChatModel();

  try {
    const replyText = await generateGeminiReply(user, conv, priorMessages, content, roleMode);
    const durationMs = Date.now() - startTime;

    aiUsageLogs.push({
      id: `ai_log_${Date.now()}`,
      userId: user.id,
      model: modelName,
      status: 'succeeded',
      durationMs,
      inputCharacters: content.length,
      outputCharacters: replyText.length,
      contextMemoryUsed: user.contextMemoryEnabled,
      occurredAt: new Date().toISOString(),
    });

    const assistantMsg: Message = {
      id: `msg_${Date.now()}_a`,
      conversationId: conv.id,
      role: 'assistant',
      content: replyText,
      createdAt: new Date().toISOString(),
    };
    messages.push(assistantMsg);
    conv.lastMessageAt = assistantMsg.createdAt;

    let updatedTitle: string | null = null;
    if (priorMessages.length === 0) {
      try {
        updatedTitle = await maybeGenerateConversationTitle(getGeminiClient(), conv, content);
      } catch {}
    }

    return res.json({
      userMessage: { ...userMsg, sentiment: { label: analysis.label, score: analysis.score } },
      assistantMessage: assistantMsg,
      sentiment: analysis,
      updatedTitle,
    });
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    const formatted = formatGeminiError(err);

    aiUsageLogs.push({
      id: `ai_log_${Date.now()}`,
      userId: user.id,
      model: modelName,
      status: 'failed',
      durationMs,
      inputCharacters: content.length,
      outputCharacters: null,
      contextMemoryUsed: user.contextMemoryEnabled,
      occurredAt: new Date().toISOString(),
    });

    return res.status(formatted.statusCode).json({
      error: formatted.message,
      userMessage: { ...userMsg, sentiment: { label: analysis.label, score: analysis.score } },
    });
  }
});

// 9b. Stream Message in Conversation (SSE)
app.post('/api/conversations/:id/messages/stream', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const conv = conversations.find((c) => c.id === req.params.id);

  if (!conv || conv.userId !== user.id) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const content = String(req.body.content || '').trim();
  const roleMode = req.body.roleMode as CompanionRole | undefined;
  if (!content) {
    return res.status(400).json({ error: 'Message content cannot be empty.' });
  }

  const priorMessages = messages.filter((m) => m.conversationId === conv.id);

  // 1. Store user message
  const userMsg: Message = {
    id: `msg_${Date.now()}_u`,
    conversationId: conv.id,
    role: 'user',
    content,
    createdAt: new Date().toISOString(),
  };
  messages.push(userMsg);
  conv.lastMessageAt = userMsg.createdAt;

  // 2. Analyze sentiment
  const analysis = analyzeSentiment(content);
  sentimentLogs.push({
    id: `sent_${Date.now()}`,
    messageId: userMsg.id,
    label: analysis.label,
    score: analysis.score,
    analyzer: analysis.analyzer,
    analyzedAt: userMsg.createdAt,
  });

  const userMsgPayload = { ...userMsg, sentiment: { label: analysis.label, score: analysis.score } };

  // 3. Crisis Detection Check
  if (checkCrisis(content)) {
    if (user.crisisReviewConsentedAt) {
      crisisReviewEvents.push({
        id: `crisis_${Date.now()}`,
        userId: user.id,
        detectedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
      });
    }

    const assistantMsg: Message = {
      id: `msg_${Date.now()}_a`,
      conversationId: conv.id,
      role: 'assistant',
      content: CRISIS_RESPONSE,
      createdAt: new Date().toISOString(),
    };
    messages.push(assistantMsg);
    conv.lastMessageAt = assistantMsg.createdAt;

    return res.json({
      crisisDetected: true,
      status: 'Support information is available below. This chat does not contact emergency services.',
      userMessage: userMsgPayload,
      assistantMessage: assistantMsg,
    });
  }

  // 4. Privacy Gate: Check Gemini Consent
  if (!user.geminiDataSharingConsentedAt) {
    return res.status(403).json({
      consentRequired: true,
      error: 'Your message was saved, but not sent to Gemini. Enable Gemini AI chat below to receive AI replies.',
      userMessage: userMsgPayload,
    });
  }

  // 5. Verify Gemini Client before starting SSE stream
  let ai: GoogleGenAI;
  try {
    ai = getGeminiClient();
  } catch (err: any) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.statusCode).json({
      error: formatted.message,
      userMessage: userMsgPayload,
    });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('user_message', { userMessage: userMsgPayload });

  const startTime = Date.now();
  const modelName = resolveChatModel();
  let fullReply = '';

  try {
    const history = buildChatHistory(user, conv, priorMessages);
    const systemInstruction = buildSystemInstruction(roleMode);

    const chat = ai.chats.create({
      model: modelName,
      history,
      config: {
        systemInstruction,
      },
    });

    const stream = await chat.sendMessageStream({
      message: content,
    });

    for await (const chunk of stream) {
      const c = chunk as GenerateContentResponse;
      if (c.text) {
        fullReply += c.text;
        sendEvent('chunk', { text: c.text });
      }
    }

    const trimmedReply = fullReply.trim();
    if (!trimmedReply) {
      throw new Error('Gemini returned an empty response. Please try again.');
    }

    const durationMs = Date.now() - startTime;
    aiUsageLogs.push({
      id: `ai_log_${Date.now()}`,
      userId: user.id,
      model: modelName,
      status: 'succeeded',
      durationMs,
      inputCharacters: content.length,
      outputCharacters: trimmedReply.length,
      contextMemoryUsed: user.contextMemoryEnabled,
      occurredAt: new Date().toISOString(),
    });

    const assistantMsg: Message = {
      id: `msg_${Date.now()}_a`,
      conversationId: conv.id,
      role: 'assistant',
      content: trimmedReply,
      createdAt: new Date().toISOString(),
    };
    messages.push(assistantMsg);
    conv.lastMessageAt = assistantMsg.createdAt;

    let updatedTitle: string | null = null;
    if (priorMessages.length === 0) {
      updatedTitle = await maybeGenerateConversationTitle(ai, conv, content);
    }

    sendEvent('done', {
      assistantMessage: assistantMsg,
      updatedTitle,
    });
    res.end();
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    const formatted = formatGeminiError(err);

    aiUsageLogs.push({
      id: `ai_log_${Date.now()}`,
      userId: user.id,
      model: modelName,
      status: 'failed',
      durationMs,
      inputCharacters: content.length,
      outputCharacters: null,
      contextMemoryUsed: user.contextMemoryEnabled,
      occurredAt: new Date().toISOString(),
    });

    sendEvent('error', { error: formatted.message });
    res.end();
  }
});

// 10. Privacy Settings
app.get('/api/user/privacy', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);

  return res.json({
    geminiConfigured,
    geminiConsent: Boolean(user.geminiDataSharingConsentedAt),
    contextMemoryEnabled: user.contextMemoryEnabled,
    crisisReviewConsent: Boolean(user.crisisReviewConsentedAt),
  });
});

app.put('/api/user/privacy', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { gemini_consent, context_memory_enabled, crisis_review_consent } = req.body;

  user.geminiDataSharingConsentedAt = gemini_consent
    ? user.geminiDataSharingConsentedAt || new Date().toISOString()
    : null;
  user.contextMemoryEnabled = Boolean(context_memory_enabled);
  user.crisisReviewConsentedAt = crisis_review_consent
    ? user.crisisReviewConsentedAt || new Date().toISOString()
    : null;

  return res.json({
    status: 'Privacy preferences updated.',
    user: {
      geminiConsent: Boolean(user.geminiDataSharingConsentedAt),
      contextMemoryEnabled: user.contextMemoryEnabled,
      crisisReviewConsent: Boolean(user.crisisReviewConsentedAt),
    },
  });
});

app.delete('/api/user/account', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { password } = req.body;

  if (!password || user.password !== password) {
    return res.status(400).json({ error: 'The password was not accepted.' });
  }

  // Delete all data associated with user
  const userConvIds = conversations.filter((c) => c.userId === user.id).map((c) => c.id);
  for (let i = conversations.length - 1; i >= 0; i--) {
    if (conversations[i].userId === user.id) conversations.splice(i, 1);
  }
  for (let i = messages.length - 1; i >= 0; i--) {
    if (userConvIds.includes(messages[i].conversationId)) messages.splice(i, 1);
  }
  for (let i = moodLogs.length - 1; i >= 0; i--) {
    if (moodLogs[i].userId === user.id) moodLogs.splice(i, 1);
  }
  for (let i = crisisReviewEvents.length - 1; i >= 0; i--) {
    if (crisisReviewEvents[i].userId === user.id) crisisReviewEvents.splice(i, 1);
  }
  for (let i = aiUsageLogs.length - 1; i >= 0; i--) {
    if (aiUsageLogs[i].userId === user.id) aiUsageLogs.splice(i, 1);
  }

  // Remove user & sessions
  const userIdx = users.findIndex((u) => u.id === user.id);
  if (userIdx !== -1) users.splice(userIdx, 1);

  for (const [token, uId] of sessions.entries()) {
    if (uId === user.id) sessions.delete(token);
  }

  return res.json({
    status: 'Your account and associated MindCare records were deleted.',
  });
});

// 11. Admin Analytics
app.get('/api/admin/analytics', requireAdmin, (req: Request, res: Response) => {
  const thirtyDaysAgo = Date.now() - 30 * 86400000;

  const crisisEventsLast30Days = crisisReviewEvents.filter(
    (e) => new Date(e.detectedAt).getTime() >= thirtyDaysAgo
  ).length;

  const aiRequestsLast30Days = aiUsageLogs.filter(
    (l) => new Date(l.occurredAt).getTime() >= thirtyDaysAgo
  ).length;

  const aiFailuresLast30Days = aiUsageLogs.filter(
    (l) => new Date(l.occurredAt).getTime() >= thirtyDaysAgo && l.status === 'failed'
  ).length;

  return res.json({
    userCount: users.length,
    conversationCount: conversations.length,
    messageCount: messages.length,
    moodLogCount: moodLogs.length,
    crisisEventsLast30Days,
    aiRequestsLast30Days,
    aiFailuresLast30Days,
  });
});

// 12. Admin Safety Reviews Queue
app.get('/api/admin/safety-reviews', requireAdmin, (req: Request, res: Response) => {
  const adminUser = (req as any).user as User;
  adminAuditLogs.push({
    id: `audit_${Date.now()}`,
    adminUserId: adminUser.id,
    action: 'view_safety_review_queue',
    occurredAt: new Date().toISOString(),
  });

  const nowTime = Date.now();
  const activeEvents = crisisReviewEvents
    .filter((e) => new Date(e.expiresAt).getTime() > nowTime)
    .sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime())
    .map((e) => {
      // Create pseudonymous hash case identifier as done in Laravel
      const hash = crypto.createHmac('sha256', 'mindcare-secret-salt').update(e.id).digest('hex').slice(0, 16);
      return {
        id: e.id,
        caseHash: `Case ${hash}`,
        detectedAt: e.detectedAt,
        expiresAt: e.expiresAt,
      };
    });

  return res.json({ events: activeEvents });
});

// Health Check Endpoints
app.get(['/up', '/api/health'], (_req: Request, res: Response) => {
  res.json({ status: 'ok', runtime: 'node-express' });
});

// --- FRONTEND INTEGRATION ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.resolve(distPath, 'index.html'));
      }
      next();
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`MindCare server running on http://${HOST}:${PORT}`);
  });
}

startServer();
