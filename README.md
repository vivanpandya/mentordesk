# MentorDesk — 1-on-1 Mentor–Student Real-Time Collaboration Platform

MentorDesk is an end-to-end 1-on-1 technical mentorship platform combining a shared Monaco code editor, real-time cursor synchronization, 1-on-1 WebRTC video/audio calling, session-scoped chat with code snippets, named code snapshots, and role-based access control.

---

## Core Capabilities

- **Role-Based Authentication (`MENTOR` / `STUDENT`)**: JWT + bcrypt authentication, protected routes, profile management, and role-enforced APIs and Socket.io rooms.
- **Private 1-on-1 Session Lifecycle**: Mentors create time-bound rooms with unique invite codes/links (`/join/[inviteCode]`), start/extend/end sessions, and enforce strict 1-on-1 capacity (one mentor + one enrolled student).
- **Real-Time Shared Monaco Editor**: Throttled Socket.io code synchronization (`150ms`) using a last-write-wins strategy with timestamp versioning, live peer cursor highlights, multi-language support (`TypeScript`, `JavaScript`, `Python`, `Java`, `C++`, `Go`, `SQL`, `HTML`), and an isolated browser Web Worker sandbox for executing JS/TS code safely.
- **1-on-1 WebRTC Video & Audio**: Peer-to-peer calling signaled over authenticated Socket.io with polite/impolite negotiation, ICE candidate buffering, mic/camera toggles, reconnect recovery, and graceful audio-only / receive-only fallbacks.
- **Persistent Session Chat & Code Snapshots**: PostgreSQL-backed messages (`TEXT`, `CODE_SNIPPET`, `SYSTEM`) with timestamps, typing indicators, one-click snippet insertion into the editor, and named checkpoint snapshots with restore support.
- **Edge-Case Resilience**: Refresh-safe state restoration, automatic disconnect/reconnect presence tracking, and server-side time-bound session expiration transitioning rooms cleanly to read-only review mode.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, TypeScript), Tailwind CSS v4, `@monaco-editor/react`, Lucide Icons, Sucrase (Web Worker JS/TS Sandbox) |
| **Backend** | Node.js, Express 4, TypeScript, Socket.io 4, Zod, `bcryptjs`, `jsonwebtoken` |
| **Realtime & Media** | Socket.io (Editor Sync, Cursors, Chat, Presence) + WebRTC (`RTCPeerConnection` + public STUN) |
| **Database & ORM** | PostgreSQL 16 + Prisma ORM (`users`, `profiles`, `sessions`, `messages`, `code_snapshots`) |
| **Testing** | Vitest + Supertest + `socket.io-client` integration suite |

---

## Project Structure

```text
mentordesk/
├── backend/                  # Express + Socket.io + Prisma API (deploy on Render / Railway)
│   ├── prisma/
│   │   ├── schema.prisma     # PostgreSQL schema
│   │   └── seed.ts           # Demo users, sessions, messages, snapshots
│   ├── src/
│   │   ├── config/env.ts     # Zod-validated environment configuration
│   │   ├── lib/              # Prisma client, JWT helpers, starter code templates
│   │   ├── middleware/       # Auth, role guards, error handler
│   │   ├── routes/           # /api/health, /api/auth/*, /api/sessions/*
│   │   ├── services/         # Time-bound session expiration worker
│   │   ├── socket/           # Socket.io JWT auth, room sync, chat, WebRTC signaling
│   │   ├── app.ts            # Express app factory
│   │   └── server.ts         # HTTP + Socket.io server entrypoint
│   └── tests/api.test.ts     # Full REST + Socket.io integration tests
├── frontend/                 # Next.js App Router frontend (deploy on Vercel)
│   └── src/
│       ├── app/              # /, /login, /register, /dashboard, /join/[inviteCode], /session/[id], /profile
│       ├── components/       # AuthProvider, Navbar, ToastProvider, CreateSessionModal, studio/*
│       └── lib/              # REST client, Socket.io client, Web Worker JS/TS sandbox
├── docs/
│   ├── ARCHITECTURE.md       # System architecture & WebRTC/Socket.io sequence diagrams
│   ├── ER_DIAGRAM.md         # PostgreSQL entity-relationship diagram
│   ├── API_REFERENCE.md      # REST endpoints & Socket.io event reference
│   └── DEPLOYMENT.md         # Manual deployment guide for Vercel + Render + PostgreSQL
├── docker-compose.yml        # Portable PostgreSQL 16 container
└── package.json              # Root workspace scripts
```

---

## Local Setup & Running

### Prerequisites

- Node.js `>= 20` (tested on v22)
- PostgreSQL `>= 15` (local service or Docker via `docker compose up -d`)

### 1. Start PostgreSQL

If using Docker (recommended — binds to `127.0.0.1:15432` so it will not clash with any existing Postgres on `5432`/`5433`):

```bash
docker compose up -d
```

Or ensure a local PostgreSQL 15+ database is running and update `DATABASE_URL` in `backend/.env`.

### 2. Install Dependencies, Create Env Files & Initialize Database

```bash
npm run install:all
npm run env:init
npm run db:setup
```

(`npm run env:init` copies `backend/.env.example` → `backend/.env` and `frontend/.env.example` → `frontend/.env.local` if they do not exist yet.)

### 3. Start Both Servers Locally

```bash
npm run dev
```

- **Frontend (Next.js)**: `http://localhost:3000`
- **Backend (Express + Socket.io)**: `http://localhost:4000`
- **Health Check**: `http://localhost:4000/api/health`

---

## Security & Production Features

- **Strict CORS**: Production mode locks REST & Socket.io origins to `CLIENT_ORIGIN` (supports exact domains and wildcard subdomains such as `https://*.vercel.app`).
- **Rate Limiting**: Auth endpoints (`/api/auth/login`, `/api/auth/register`) are rate-limited (`20 req / 15m` per IP), general API routes (`120 req / min`), session mutations (`30 req / 5m`), plus per-socket sliding-window limits on code, cursor, language, and chat events.
- **Security Headers & Input Hardening**: Helmet (`X-Frame-Options: DENY`, HSTS in prod, `Permissions-Policy` in `frontend/vercel.json`), 512KB JSON body caps, `bcrypt` hashing (12 rounds in production), password complexity (`8+ chars`, letter + number), and strict `JWT_SECRET` startup verification in production.
- **Zero Temporary Accounts**: Production deployments start with a clean empty database—register your own Mentor and Student accounts at `/register`.

> **Tip for testing 1-on-1 collaboration on one computer:** Register or sign in as a Mentor in a regular browser window and as a Student in an Incognito/Private window, then join the session via invite link.

---

## Verification & Scripts

```bash
# Build both backend TypeScript and frontend Next.js production bundles
npm run build

# Run backend API + Socket.io integration tests and frontend ESLint
npm test
```

---

## Documentation

- [System Architecture & Real-Time Flows](./docs/ARCHITECTURE.md)
- [Database ER Diagram](./docs/ER_DIAGRAM.md)
- [REST & Socket.io API Reference](./docs/API_REFERENCE.md)
- [Manual Deployment Guide (Vercel + Render + PostgreSQL)](./docs/DEPLOYMENT.md)
