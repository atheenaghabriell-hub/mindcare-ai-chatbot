# mindcare-ai-chatbot
AI-Powered Mental Health Support Chatbot for Students using Laravel, Sentiment Analysis, and Generative AI.
# MindCare AI Chatbot

## Overview

A web-based AI Mental Health Support Chatbot developed for capstone research.

## Objectives

- Provide preliminary emotional support
- Detect user sentiment
- Recommend mental health resources
- Maintain conversation history

## Tech Stack

- Laravel
- Bootstrap
- PostgreSQL
- Gemini API
- VADER Sentiment Analysis

## Run with Docker and Neon

1. Copy the Docker-specific environment template without replacing any existing `.env`:
   ```powershell
   Copy-Item .env.docker.example .env.docker
   ```
2. Set `DB_URL` to your Neon pooled connection URL. Set `GEMINI_API_KEY` to your Google AI Studio key and `GEMINI_MODEL` to a model ID available to that project. Both Gemini settings are read by Laravel on the server; do not expose the key in browser code or a `VITE_*` variable. Generate an application key:
   ```powershell
   docker compose build
   docker compose run --rm app php artisan key:generate --show
   ```
   Copy the generated key into `APP_KEY` in `.env.docker`.
3. Before first use, apply the Laravel migrations to Neon using the direct (non-pooled) URL. Follow the [Neon deployment instructions](docs/DEPLOYMENT-RENDER-NEON-GITHUB.md#neon-postgresql).
4. Start the app:
   ```powershell
   docker compose up --build
   ```
   Open `http://localhost:8080`. `docker compose down` stops the app.

The container uses Neon for database-backed sessions. A missing database connection or unapplied migrations can cause login pages to return HTTP 500. Never commit `.env.docker` or share its secrets.

## Status

Planning Phase

## Administrator log reader

Signed-in administrators can open **Application logs** from the navigation to read recent `.log` files in the app's `storage/logs` folder. The reader shows at most the latest 300 lines and reads no more than 512 KB per request. Hosting-provider logs and logs stored outside this folder are not available in the app.
