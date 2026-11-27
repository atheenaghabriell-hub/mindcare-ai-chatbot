# MindCare MVP Setup and Testing Guide

This is an educational wellbeing prototype, not a clinical service or emergency response system.

## Local Setup

1. Ensure Node.js `>=22.18.0` and npm are installed.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` if needed and configure `GEMINI_API_KEY`.
4. Typecheck and build:
   - `npm run lint`
   - `npm run build`
5. Start the development server: `npm run dev` (binds to `0.0.0.0:3000`).
6. Test production mode locally:
   - `npm run build && NODE_ENV=production npm start`
   - Verify `GET http://127.0.0.1:3000/api/health` returns `{"status":"ok","runtime":"node-express"}`.

## Demo Credentials

The in-memory store seeds two accounts on server start:

- **Regular User**: `demo@mindcare.internal` / `password123`
- **Administrator**: `admin@mindcare.internal` / `admin12345`

## Core Verification Flows

1. **Authentication & Registration**: Sign in with a demo account or register a new account after acknowledging the privacy notice.
2. **Dashboard & Mood Check-ins**: Log a mood (`very_low` through `very_good`) with optional intensity (`1–5`) and confirm the Chart.js 7-day trend chart and reflection insight update.
3. **Multi-Turn Gemini Chat**: Click **Start new conversation** or **New conversation**, choose a companion mode (`Supportive Listener`, `Guided Reflection`, `Calm & Grounding`), opt in to Gemini sharing if not already enabled, and send a message to verify SSE streaming and conversation history.
4. **Crisis Detection & Footer Resources**:
   - Sending a high-risk phrase returns immediate local crisis guidance and bypasses Gemini.
   - Clicking **Emergency Mental Health Resources & Crisis Hotlines** in the footer opens the regional crisis hotline modal from any screen.
5. **Privacy & Account Deletion**: Toggle Gemini consent, cross-conversation context memory, and opt-in metadata safety review in **Privacy**, or permanently delete an account with password confirmation.
6. **Admin Analytics & Safety Queue**: Sign in as admin to view aggregate counts and the pseudonymized (`Case <hash>`) safety review queue.
