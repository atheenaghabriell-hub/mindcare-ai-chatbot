# MindCare AI Chatbot

An educational mental wellbeing companion, mood tracker, and reflective AI chat prototype powered by Node.js, Express, React, and Google Gemini (`@google/genai`).

> **Important:** MindCare is an educational wellbeing prototype, not a licensed therapist, clinical assessment tool, or emergency service.

## Overview

- **Multi-turn Gemini Chat**: Server-side `@google/genai` integration (`gemini-4-hydrogen` for streaming wellbeing conversations and `gemini-3.1-flash-lite` for conversation auto-titling) with selectable companion roles.
- **Crisis Safety Detection**: Real-time bilingual (English & Tagalog) phrase screening that immediately surfaces crisis guidance and local/international hotlines without calling the LLM.
- **Mood & Sentiment Tracking**: Daily mood check-ins with Chart.js 7-day intensity visualization and experimental lexical sentiment signals.
- **Privacy Controls**: Explicit opt-in consent for Gemini processing, optional cross-conversation context memory, optional metadata-only safety review, and one-click account deletion.
- **Admin Portal**: Aggregate usage counts and pseudonymized safety-review metadata queue.

## Tech Stack

- **Backend**: Node.js (>=22.18.0), Express 5 (`server.ts`), `@google/genai`
- **Frontend**: React 19, TypeScript, Vite 7, Bootstrap 5, Chart.js
- **Storage**: In-memory prototype store (ephemeral per server lifecycle)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Start the development server (Express API + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```
4. Build and run in production mode:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Documentation

- [`docs/DEPLOYMENT-RENDER-NEON-GITHUB.md`](docs/DEPLOYMENT-RENDER-NEON-GITHUB.md) — Deployment guide for Node.js/Express hosting and environment configuration
- [`docs/GEMINI-CHAT-FAILURE-DIAGNOSIS.md`](docs/GEMINI-CHAT-FAILURE-DIAGNOSIS.md) — Server-side Gemini request flow and error troubleshooting
- [`docs/MVP-TESTING.md`](docs/MVP-TESTING.md) — Local verification, demo credentials, and safety behavior notes
