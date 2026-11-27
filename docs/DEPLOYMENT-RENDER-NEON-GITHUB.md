# Deployment Guide (Node.js / Express / Vite)

MindCare runs as a single full-stack Node.js (`>=22.18.0`) process (`server.ts`) that serves both the Express 5 REST/SSE API (`/api/*`) and the built Vite + React frontend (`dist/`).

## Build and Start Commands

| Phase | Command | Purpose |
|---|---|---|
| Install | `npm install` | Installs runtime and build dependencies |
| Typecheck | `npm run lint` | Runs `tsc --noEmit` across client and server TypeScript |
| Build | `npm run build` | Compiles the React/Bootstrap/Chart.js frontend into `dist/` |
| Production Start | `npm start` (`node server.ts`) | Serves `dist/` static assets, SPA fallback, and `/api/*` routes on port `3000` (or `process.env.PORT`) |
| Development | `npm run dev` (`tsx server.ts`) | Runs Express with Vite dev middleware on `0.0.0.0:3000` |

## Required Environment Variables

Configure secrets in your hosting provider's Secrets / Environment settings (never commit `.env` files to Git):

```dotenv
GEMINI_API_KEY=<your Google AI Studio Gemini API key>
GEMINI_MODEL=gemini-4-hydrogen
PORT=3000
NODE_ENV=production
```

- **`GEMINI_API_KEY`**: Server-side only. Accessed via `process.env.GEMINI_API_KEY` inside `server.ts`. Never expose this in browser code or `VITE_*` variables.
- **`GEMINI_MODEL`**: Defaults to `gemini-4-hydrogen`. Fast conversation title generation uses `gemini-3.1-flash-lite`.
- **`NODE_ENV`**: Must be `production` when running `npm start` so Express serves the compiled `dist/` bundle instead of mounting Vite's dev middleware.

## Health Checks & Routing

- **Health endpoints**: `GET /up` and `GET /api/health` return `200 OK` with `{ "status": "ok", "runtime": "node-express" }`.
- **Host & Port**: `server.ts` binds to `0.0.0.0` and `Number(process.env.PORT) || 3000`.
- **Express 5 SPA Fallback**: In production mode, Express serves `dist/` via `express.static` and falls back to `dist/index.html` using `app.use(...)` for non-`/api` `GET` requests (avoiding Express 5 `path-to-regexp` wildcard `*` syntax errors).

## GitHub Actions CI

- `.github/workflows/ci.yml` runs on pushes and pull requests using Node.js 22:
  1. `npm install`
  2. `npm run lint`
  3. `npm run build`
  4. Starts `NODE_ENV=production node server.ts` and verifies `GET /api/health`.

## Persistence & Safety Notes

- The current runtime uses an in-memory store seeded with demo accounts (`demo@mindcare.internal` and `admin@mindcare.internal`) and sample reflections. Data resets when the server restarts or container sleeps.
- For durable multi-instance persistence in future phases, connect a managed PostgreSQL database (such as Cloud SQL or Neon) with server-side TLS/Unix socket configuration.
- Crisis phrase matching is a heuristic safety layer and not a clinical screening tool or monitored emergency service.
