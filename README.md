# MentorDesk — 1-on-1 Mentor–Student Real-Time Collaboration Platform

MentorDesk is an end-to-end 1-on-1 technical mentorship platform combining a shared Monaco code editor, real-time cursor synchronization, peer-to-peer WebRTC video/audio calling, an isolated browser JS/TS Web Worker sandbox, persistent session chat with code snippets, named code checkpoints, and role-enforced authentication with cryptographic password recovery.

---

## Architecture Overview

MentorDesk decouples the stateless Next.js frontend (**Vercel**) from the stateful Express + Socket.io application server, PostgreSQL database (**Prisma ORM**), and outbound transactional mailer (**SMTP / Resend**).

```mermaid
flowchart TB
  subgraph Clients["Browser Workspaces (1-on-1 Strict Isolation)"]
    M["Mentor Client\nNext.js 16 · Monaco · WebRTC"]
    S["Student Client\nNext.js 16 · Monaco · WebRTC"]
    WW["Isolated Web Worker Sandbox\nSucrase TS Transpiler · 3.5s Guard"]
    M --- WW
    S --- WW
  end

  subgraph Edge["Edge & Static Delivery (Vercel)"]
    V["Next.js App Router\nSecurity Headers · Camera/Mic Policy"]
  end

  subgraph Core["Application Tier (Node.js / Express / Socket.io)"]
    API["REST Gateway (/api/*)\nHelmet · CORS · Zod · Rate Limiters"]
    RT["Socket.io Gateway\nJWT Handshake · Presence · LWW Sync · Signal Relay"]
    TM["Session Timeout Worker\nInterval Expiration Sweep"]
    MAIL["Transactional Mailer\nSMTP Relay (2525 / 587 / 465) · Resend API"]
  end

  subgraph Infra["Persistence & NAT Traversal"]
    PG[("PostgreSQL 16\n6 Normalized Tables via Prisma")]
    ICE["STUN / TURN Infrastructure\nstun.l.google.com:19302"]
    RELAY["Mail Relay\nMailjet / Gmail SMTP / Resend"]
  end

  M -->|"HTTPS + Page Assets"| V
  S -->|"HTTPS + Page Assets"| V
  M <-->|"HTTPS REST · Bearer JWT / Cookie"| API
  S <-->|"HTTPS REST · Bearer JWT / Cookie"| API
  M <-->|"WSS · Socket.io"| RT
  S <-->|"WSS · Socket.io"| RT
  M <-->|"WebRTC DTLS/SRTP Media"| S
  M -.->|"ICE Discovery"| ICE
  S -.->|"ICE Discovery"| ICE

  API <-->|"Prisma Client"| PG
  RT <-->|"400ms Debounced Flush"| PG
  TM -->|"Expire Overdue Rooms"| PG
  TM -->|"session:timeout"| RT
  API -->|"Password Reset Dispatch"| MAIL
  MAIL -->|"SMTP / HTTPS"| RELAY
```

---

## Core Engineering Capabilities

| Domain | Architecture & Implementation |
| --- | --- |
| **Role-Based Auth & Recovery** | Distinct `MENTOR` and `STUDENT` roles backed by `bcrypt` (`12` rounds in production, `10` in development), dual JWT transport (`HttpOnly` cookie + `Bearer`), CSPRNG `32`-byte SHA-256 hashed password reset tokens (`15m` TTL, single-use atomic consumption), and authenticated password rotation. |
| **Private 1-on-1 Rooms** | Mentors generate unique `md-xxxxxx` invite links (`/join/[inviteCode]`). Room enrollment strictly locks capacity to one mentor and one student (`403 SESSION_FULL` for additional claimants). |
| **Shared Monaco Studio** | Real-time code synchronization (`150ms` client throttle) using timestamped last-write-wins (`version`) conflict resolution, loop-suppression refs, remote peer line/caret decorations, and `400ms` server-side debounced PostgreSQL persistence across `8` languages (`TypeScript`, `JavaScript`, `Python`, `Java`, `C++`, `Go`, `SQL`, `HTML`). |
| **In-Browser JS/TS Sandbox** | Executes JavaScript and Sucrase-transpiled TypeScript inside an isolated `Blob` Web Worker with `console` interception and a strict `3.5s` timeout guard against infinite loops. |
| **1-on-1 WebRTC Media** | Peer-to-peer A/V over `RTCPeerConnection` signaled via authenticated Socket.io rooms using deterministic glare resolution (`MENTOR` initiator/impolite, `STUDENT` polite rollback), ICE candidate pre-description buffering, automatic `restartIce()`, and graceful audio-only / receive-only degradation. |
| **Chat & Named Snapshots** | PostgreSQL-backed `TEXT`, `CODE_SNIPPET`, and `SYSTEM` room messages (`8,000` char limit) with live typing state, one-click snippet editor insertion, named checkpoint snapshots (`200,000` char cap), and full-room restore broadcasts. |

---

## Real-Time Collaboration & WebRTC Signaling Flow

```mermaid
sequenceDiagram
  autonumber
  participant Mentor as Mentor Client
  participant API as Express + Socket.io
  participant DB as PostgreSQL
  participant Student as Student Client

  Mentor->>API: POST /api/sessions
  API->>DB: Persist session + initial snapshot
  API-->>Mentor: 201 Created { inviteCode }

  Student->>API: POST /api/sessions/join { inviteCode }
  API->>DB: Bind studentId + activate session timer
  API-->>Student: 200 OK { session }
  API-->>Mentor: session:updated + chat:new (SYSTEM)

  Mentor->>API: socket connect + session:join (JWT verified)
  Student->>API: socket connect + session:join (JWT verified)
  API-->>Mentor: session:state + room:presence
  API-->>Student: session:state + room:presence

  Note over Mentor,Student: Shared Editor Synchronization (150ms Throttle / Last-Write-Wins)
  Mentor->>API: code:change { code, version }
  API-->>Student: code:sync { code, version, updatedBy }
  API->>DB: Debounced flush (400ms) -> sessions.current_code

  Note over Mentor,Student: WebRTC Perfect Negotiation (Mentor Initiator, Student Polite)
  Student->>API: webrtc:ready
  API-->>Mentor: webrtc:peer-ready
  Mentor->>API: webrtc:offer (SDP)
  API-->>Student: webrtc:offer
  Student->>API: webrtc:answer (SDP)
  API-->>Mentor: webrtc:answer
  Mentor->>API: webrtc:ice-candidate
  Student->>API: webrtc:ice-candidate
  Mentor<-->Student: Direct P2P Audio / Video Stream
```

---

## Session State Lifecycle

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED : Mentor creates scheduled room
  [*] --> ACTIVE : Mentor starts immediately

  SCHEDULED --> ACTIVE : Mentor triggers start or Student claims invite
  ACTIVE --> ACTIVE : Mentor extends duration (+5 to +60 min)
  ACTIVE --> ENDED : Mentor manually ends session
  ACTIVE --> EXPIRED : Server timeout worker / API check detects expiresAt elapsed

  SCHEDULED --> ENDED : Mentor closes room early
  ENDED --> [*] : Read-only review & snapshots preserved
  EXPIRED --> [*] : Read-only review & snapshots preserved
```

---

## Database Schema (PostgreSQL + Prisma ORM)

```mermaid
erDiagram
  users ||--|| profiles : "has 1-to-1"
  users ||--o{ password_reset_tokens : "issues"
  users ||--o{ sessions : "mentors (mentor_id)"
  users ||--o{ sessions : "enrolls (student_id)"
  users ||--o{ messages : "authors"
  users ||--o{ code_snapshots : "saves"
  sessions ||--o{ messages : "stores"
  sessions ||--o{ code_snapshots : "records"

  users {
    uuid id PK
    string email UK
    string password_hash
    enum role "MENTOR | STUDENT"
    timestamp created_at
    timestamp updated_at
  }

  password_reset_tokens {
    uuid id PK
    uuid user_id FK
    string token_hash UK
    timestamp expires_at
    timestamp used_at "nullable"
    timestamp created_at
  }

  profiles {
    uuid id PK
    uuid user_id FK,UK
    string full_name
    string headline
    string bio
    string[] skills
    string timezone
    string github_url
    string avatar_url "nullable"
    timestamp created_at
    timestamp updated_at
  }

  sessions {
    uuid id PK
    string invite_code UK
    string title
    string topic
    uuid mentor_id FK
    uuid student_id FK "nullable"
    enum status "SCHEDULED | ACTIVE | ENDED | EXPIRED"
    string language
    text current_code
    int duration_minutes
    timestamp scheduled_at "nullable"
    timestamp started_at "nullable"
    timestamp expires_at "nullable"
    timestamp ended_at "nullable"
    timestamp created_at
    timestamp updated_at
  }

  messages {
    uuid id PK
    uuid session_id FK
    uuid sender_id FK "nullable"
    enum type "TEXT | CODE_SNIPPET | SYSTEM"
    text content
    string language "nullable"
    timestamp created_at
  }

  code_snapshots {
    uuid id PK
    uuid session_id FK
    uuid author_id FK
    string label
    string language
    text code
    timestamp created_at
  }
```

---

## Authentication & Password Recovery Flow

```mermaid
sequenceDiagram
  autonumber
  participant User as Browser Client
  participant Auth as Auth Router (/api/auth)
  participant DB as PostgreSQL
  participant Mail as Mailer (SMTP / Resend)

  User->>Auth: POST /api/auth/forgot-password { email }
  Note over Auth: Enforces authRateLimiter (20 req / 15m per IP)
  Auth->>DB: Lookup user by normalized email
  Auth->>Auth: Generate 32-byte CSPRNG token + SHA-256 hash
  Auth->>DB: Transaction: clear prior unused tokens + insert 15m record
  Auth->>Mail: Dispatch HTML + plain-text reset URL via SMTP or Resend
  alt Mail delivery fails
    Auth->>DB: Delete unsent token
    Auth-->>User: 502 EMAIL_DELIVERY_FAILED
  else Dispatched or generic non-enumeration path
    Auth-->>User: 200 Generic confirmation response
  end

  User->>Auth: POST /api/auth/reset-password { token, password }
  Auth->>DB: Lookup SHA-256(token) + verify unused & unexpired
  Auth->>DB: Atomic transaction: update passwordHash, stamp usedAt, purge active tokens
  Auth-->>User: 200 Password updated
```

---

## Traffic Protection & Rate-Limiting Profile

MentorDesk applies layered HTTP IP rate limiting (`express-rate-limit`) alongside per-socket sliding-window throttling to prevent brute-force credential attacks and WebSocket flooding:

```mermaid
xychart-beta
  title "Rate Limit Thresholds Across HTTP and Socket.io Transports"
  x-axis ["API (1m)", "Session Ops (5m)", "Auth/Reset (15m)", "Code Sync (2s)", "Cursor Sync (2s)", "Chat Send (15s)", "Lang Switch (5s)"]
  y-axis "Max Requests / Events per Window" 0 --> 130
  bar [120, 30, 20, 50, 40, 25, 12]
```

### Security Controls Matrix

| Control Layer | Implementation |
| --- | --- |
| **HTTP Security Headers** | Helmet (`frameguard: deny`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, production `HSTS` `1y`) + `frontend/vercel.json` (`Permissions-Policy: camera=(self), microphone=(self), geolocation=()`) |
| **CORS Origin Guard** | `NODE_ENV=production` restricts HTTP & Socket.io origins strictly to `CLIENT_ORIGIN` with DNS-safe wildcard subdomain matching (`[a-zA-Z0-9.-]+`) |
| **Authentication & Passwords** | `bcryptjs` hashing (`12` rounds in prod), complexity rule (`>= 8` chars + letter + number), dual `HttpOnly`/`SameSite` cookie & Bearer JWT, production `JWT_SECRET` strength guard (`>= 32` chars) |
| **Payload & Input Bounds** | Strict Zod validation on all routes, `512kb` JSON HTTP body cap, `256 KB` Socket.io frame limit, `200,000` char editor code cap, `8,000` char message cap |

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16.5 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, `@monaco-editor/react`, Framer Motion, Lucide React, Sucrase |
| **Backend** | Node.js 22+, Express 4, TypeScript 5, Socket.io 4, Zod, `bcryptjs`, `jsonwebtoken`, Helmet, `express-rate-limit`, Nodemailer |
| **Database** | PostgreSQL 16 + Prisma ORM v6 |
| **Testing & Tooling** | Vitest, Supertest, React Testing Library, `socket.io-client`, ESLint (`eslint-config-next`), Docker Compose |

---

## Repository Structure

```text
mentordesk/
├── backend/                        # Express REST API, Socket.io hub, Prisma ORM
│   ├── prisma/
│   │   ├── schema.prisma           # PostgreSQL models and composite indexes
│   │   └── seed.ts                 # Guarded development fixture seed (--demo)
│   ├── src/
│   │   ├── auth/                   # Auth & SHA-256 password reset services
│   │   ├── config/env.ts           # Zod-validated environment schema & origin helpers
│   │   ├── controllers/            # Thin HTTP request/response handlers
│   │   ├── lib/                    # Prisma client, JWT, CORS policy, templates, Zod schemas
│   │   ├── middlewares/            # Auth guards, RBAC, rate limiters, CORS & error handler
│   │   ├── routes/                 # Declarative /api/health, /api/auth/*, /api/sessions/*
│   │   ├── services/               # Transactional mailer, session & snapshot business logic
│   │   ├── socket/                 # JWT handshake, room sync, presence store, WebRTC relay
│   │   ├── types/                  # Backend & Express TypeScript contracts
│   │   ├── workers/                # Session timeout background expiration sweep
│   │   ├── app.ts                  # Express application pipeline
│   │   └── server.ts               # HTTP + Socket.io bootstrap and graceful shutdown
│   └── tests/
│       ├── unit/                   # Pure logic specs (JWT, CORS, SMTP, validators, templates, helpers)
│       └── integration/            # End-to-end PostgreSQL REST API & Socket.io signaling suites
├── frontend/                       # Next.js App Router client
│   ├── src/
│   │   ├── app/                    # Thin Next.js App Router entries (/, /login, /register, /forgot-password, /reset-password, /dashboard, /profile, /join/[inviteCode], /session/[id])
│   │   ├── auth/                   # Password policy evaluator & safe redirect route guards
│   │   ├── components/ui/          # Reusable UI primitives (Navbar, AvatarBadge, StatusBadge, PasswordStrengthMeter)
│   │   ├── features/               # Feature modules (landing, auth, sessions, studio + useWebRtcCall)
│   │   ├── lib/                    # Modular REST client (api/*), Socket.io helper, ICE parser, sandbox runner
│   │   ├── store/                  # Context stores & hooks (auth.store, toast.store, studio.store)
│   │   ├── types/                  # Frontend TypeScript contracts
│   │   └── workers/                # Isolated Blob Web Worker script builder & timeout constant
│   ├── tests/
│   │   ├── unit/                   # Utility, password strength, ICE config, sandbox & API client specs
│   │   └── integration/            # React component interaction specs across auth, modal & studio
│   └── vercel.json                 # Vercel edge headers and WebRTC media permissions
├── docs/
│   ├── ARCHITECTURE.md             # System architecture & signaling sequence diagrams
│   ├── ER_DIAGRAM.md               # Database entity-relationship schema & indexes
│   ├── API_REFERENCE.md            # REST endpoints & Socket.io protocol reference
│   └── DEPLOYMENT.md               # Vercel, Render, PostgreSQL & email transport specifications
├── tests/README.md                 # Unified unit & integration test index
├── docker-compose.yml              # PostgreSQL 16 service mapped to 127.0.0.1:15432
├── render.yaml                     # Render web service + managed PostgreSQL blueprint
└── package.json                    # Monorepo workspace orchestration scripts
```

---

## Configuration Reference

### Backend (`backend/.env` / Render Environment)

| Variable | Default / Scope | Description |
| --- | --- | --- |
| `PORT` | `4000` | HTTP and WebSocket bind port |
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `DATABASE_URL` | Required | PostgreSQL connection URI |
| `JWT_SECRET` | Required | Symmetric HMAC signing key (`>= 32` chars enforced in production) |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Comma-separated allowed CORS origins |
| `FRONTEND_URL` | Derived / Required in prod | Target frontend origin for password reset emails |
| `SESSION_TIMEOUT_CHECK_MS` | `30000` | Background expiration worker interval |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Auth rate-limiter window duration |
| `RATE_LIMIT_MAX_AUTH` | `20` | Auth/reset requests per IP per window |
| `RATE_LIMIT_MAX_API` | `120` | API requests per IP per minute |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `587` / `false` | SMTP relay host and TLS mode (`465` enforces implicit SSL; `2525` supported for cloud PaaS) |
| `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP credentials and sender header (`MentorDesk <addr>`) |
| `RESEND_API_KEY` | Optional | Resend HTTPS API credential (overrides SMTP when present) |

### Frontend (`frontend/.env.local` / Vercel Environment)

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend base origin (empty for same-origin Next.js proxy) |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.io backend origin (empty for same-origin Next.js proxy) |
| `BACKEND_PROXY_URL` | Upstream proxy destination (`http://localhost:4000`) |
| `NEXT_PUBLIC_ICE_SERVERS` | JSON array of STUN/TURN `RTCIceServer` endpoints |

---

## Workspace Scripts

| Script | Scope | Purpose |
| --- | --- | --- |
| `npm run install:all` | Monorepo | Installs root, backend, and frontend packages |
| `npm run env:init` | Monorepo | Provisions `.env` and `.env.local` from templates |
| `npm run db:setup` | Backend | Generates Prisma Client and pushes PostgreSQL schema |
| `npm run dev` | Monorepo | Launches concurrent backend API (`4000`) and frontend web (`3000`) servers |
| `npm run build` | Monorepo | Compiles backend TypeScript (`dist/`) and Next.js production build |
| `npm run test:unit` | Monorepo | Runs backend and frontend unit test suites |
| `npm run test:integration` | Monorepo | Runs backend PostgreSQL/Socket.io and frontend React integration suites |
| `npm test` | Monorepo | Runs all unit suites, all integration suites, and Next.js ESLint |

---

## Reference Documentation

- [System Architecture & Real-Time Signaling](./docs/ARCHITECTURE.md)
- [Entity-Relationship Schema & Indexes](./docs/ER_DIAGRAM.md)
- [REST & Socket.io Protocol Reference](./docs/API_REFERENCE.md)
- [Infrastructure & Deployment Specification](./docs/DEPLOYMENT.md)
