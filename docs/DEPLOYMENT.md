# Infrastructure & Deployment Specification

MentorDesk separates the stateless Next.js client (**Vercel**) from the persistent Express/Socket.io application tier and PostgreSQL database (**Render**, **Railway**, or Node/Docker host).

---

## Deployment Topology

```mermaid
flowchart LR
  User["Mentor / Student Browsers"] -->|"HTTPS"| Vercel["Vercel Edge & Next.js 16 Client"]
  User -->|"HTTPS REST + WSS Socket.io"| RenderAPI["Render Node.js Service (Express + Socket.io)"]
  User <-->|"WebRTC DTLS/SRTP P2P"| User
  User -.->|"STUN / TURN ICE"| ICE["STUN / TURN Infrastructure"]
  RenderAPI <-->|"Prisma Client (SSL)"| PG[("Managed PostgreSQL 16")]
  RenderAPI -->|"SMTP Port 2525 / HTTPS API"| Mail["Outbound Mail Relay (Mailjet / Resend)"]
```

---

## Target Service Specifications

### 1. Database Layer (PostgreSQL 16)

Managed PostgreSQL (`Render PostgreSQL`, `Supabase`, or `Neon`) with SSL enforcement:

| Parameter | Specification |
| --- | --- |
| Engine | PostgreSQL 15+ (16 recommended) |
| Schema Sync Command | `npx prisma db push` (runs from `backend/`) |
| Connection Format | `postgresql://USER:PASSWORD@HOST:5432/mentordesk?sslmode=require` |
| Initial Seed State | Empty schema (`users` table starts with 0 rows) |

---

### 2. Backend Service (Render Web Service / `render.yaml`)

Blueprint specification defined in [`render.yaml`](../render.yaml):

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node.js 22+ |
| Build Command | `npm install --include=dev && npm run db:generate && npm run build` |
| Start Command | `npm run db:push && npm start` |
| Health Check Path | `/api/health` → `200 {"status":"ok","database":"connected"}` |

#### Backend Environment Matrix

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Yes | Must be `production` (enforces HSTS, `Secure`/`SameSite=None` cookies, `bcrypt` cost 12, and strong `JWT_SECRET` guard) |
| `PORT` | Yes | HTTP & WebSocket listening port (`4000` default or platform-injected) |
| `DATABASE_URL` | Yes | SSL-enabled PostgreSQL connection string |
| `JWT_SECRET` | Yes | Cryptographically random signing key (`>= 32` characters; blocks startup if weak in production) |
| `JWT_EXPIRES_IN` | No | Session JWT TTL (default `7d`) |
| `CLIENT_ORIGIN` | Yes | Comma-separated permitted CORS origins (supports wildcard subdomains such as `https://*.vercel.app`) |
| `FRONTEND_URL` | Yes | Canonical public web origin used to generate `/reset-password?token=...` links |
| `RATE_LIMIT_WINDOW_MS` | No | Auth rate-limit window in ms (default `900000`) |
| `RATE_LIMIT_MAX_AUTH` | No | Max auth/reset requests per IP per window (default `20`) |
| `RATE_LIMIT_MAX_API` | No | Max API requests per IP per minute (default `120`) |

#### Outbound Email Transport Profiles

The mailer in [`backend/src/services/mailer.service.ts`](../backend/src/services/mailer.service.ts) prioritizes `RESEND_API_KEY` if present, otherwise initializes Nodemailer SMTP with `10s` connection/greeting and `15s` socket timeouts:

| Profile | Environment Variables | Network Compatibility Notes |
| --- | --- | --- |
| **Port 2525 SMTP Relay** *(Mailjet / SMTP2GO)* | `SMTP_HOST`, `SMTP_PORT=2525`, `SMTP_SECURE=false`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Works on Render Free tier, which blocks outbound ports `25`, `465`, and `587` |
| **Standard SMTP** *(Gmail / Paid Host)* | `SMTP_HOST`, `SMTP_PORT=587` (or `465`), `SMTP_SECURE=false` (`true` for `465`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Requires outbound ports `465`/`587` (supported locally and on paid compute plans) |
| **Resend HTTPS API** | `RESEND_API_KEY`, `SMTP_FROM` | HTTPS egress on port `443`; requires a verified sending domain for arbitrary recipient delivery |

---

### 3. Frontend Client (Vercel / `frontend/vercel.json`)

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | `Next.js` |
| Build Command | `npm run build` |
| Security Headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, `Strict-Transport-Security` |

#### Frontend Environment Matrix

| Variable | Required | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Yes | Public HTTPS origin of the backend service |
| `NEXT_PUBLIC_SOCKET_URL` | Yes | Public HTTPS/WSS origin of the backend service |
| `NEXT_PUBLIC_ICE_SERVERS` | No | JSON array of STUN/TURN `RTCIceServer` objects for WebRTC NAT traversal |
