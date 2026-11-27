## 2026-11-27

### Stack migration
- Replaced the Laravel/PHP runtime with Node.js, Express 5, React, TypeScript, and Vite.
- Added a seeded in-memory store, production SPA fallback, and `/up` and `/api/health` health checks.
- Updated Gemini chat to use multi-turn SSE streaming with explicit consent and readable API errors.
- Added emergency hotline resources and deployment, diagnosis, and MVP testing documentation.

### Runtime
- Requires Node.js `>=22.18.0`.
- Start locally with `npm run dev`; build with `npm run build` and serve with `npm start`.
- Application data is in memory and resets when the server restarts.
