# AI Election Assistant

Interactive election guidance app with a React + Tailwind frontend and an Express + Gemini backend.

## Structure

- `frontend/` React UI built with Vite
- `backend/` Express API that proxies Gemini requests

## Setup

1. Install dependencies in `frontend` and `backend`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Add your Gemini API key.
4. Start backend and frontend servers.

## Environment

Backend:

- `GEMINI_API_KEY`
- `PORT`
- `CLIENT_ORIGIN`

Frontend:

- `VITE_API_BASE_URL`
