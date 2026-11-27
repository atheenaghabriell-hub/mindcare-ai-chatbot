# Gemini Chat Failure Diagnosis

This note documents the server-side Gemini integration in `server.ts`, how streaming responses and errors flow to the React client (`src/components/ChatRoom.tsx`), and how to resolve common API issues.

## Request Flow

1. The user submits a message in `src/components/ChatRoom.tsx`, which calls `api.sendMessageStream()` in `src/api.ts` (`POST /api/conversations/:id/messages/stream`, with a non-streaming fallback endpoint at `POST /api/conversations/:id/messages`).
2. `server.ts` authenticates the Bearer token, validates non-empty content, persists the user message, and records experimental lexical sentiment metadata.
3. **Crisis check**: `checkCrisis()` scans for high-risk English and Tagalog phrases. If matched, it immediately returns the local safety response without calling Gemini.
4. **Privacy gate**: If `user.geminiDataSharingConsentedAt` is `null`, the server returns `403` (`consentRequired: true`) and the UI offers a one-click **Enable Gemini AI Chat** opt-in right inside the chat composer.
5. **Gemini call**: `getGeminiClient()` initializes `new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } })` using `process.env.GEMINI_API_KEY`, then calls `ai.chats.create({ model: 'gemini-4-hydrogen', history, config: { systemInstruction } })` and `chat.sendMessageStream({ message })`.
6. Chunks stream back to the browser over Server-Sent Events (`event: chunk`), followed by `event: done` once persisted. On the first message of a `"Reflection ..."` conversation, `gemini-3.1-flash-lite` generates a short conversation title.

## Environment Variables

- `GEMINI_API_KEY` — Required server-side secret. `normalizeApiKey()` trims whitespace, surrounding quotes, and accidental `GEMINI_API_KEY=` prefixes.
- `GEMINI_MODEL` — Optional override (defaults to `gemini-4-hydrogen`; deprecated `1.5`, `2.0`, and `2.5` model strings are automatically mapped to `gemini-4-hydrogen`).

## Troubleshooting Common Errors

- **`API_KEY_INVALID` / HTTP `400`**: Verify the key stored under **`GEMINI_API_KEY`** in **Settings > Secrets** (or `.env` locally) is active, has no extra characters, and restart the dev server after updating secrets.
- **`PERMISSION_DENIED` / HTTP `403`**: Ensure the API key has access to the Generative Language API and does not have browser-only HTTP referrer restrictions (requests originate server-side from Node.js).
- **`RESOURCE_EXHAUSTED` / HTTP `429`**: Rate limit or quota exceeded on the configured Google project; retry after a short pause or check quota/billing.
- **`NOT_FOUND` / HTTP `404`**: Check `GEMINI_MODEL` and ensure it references an active supported model (`gemini-4-hydrogen` or `gemini-3.1-flash-lite`).
- **Missing key / HTTP `503`**: `GEMINI_API_KEY` is empty or unset in the server environment.
