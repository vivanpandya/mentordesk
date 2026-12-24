# Manual Deployment Guide (Vercel + Render + PostgreSQL)

MentorDesk is split cleanly into two independent deployable applications so you can deploy **Frontend on Vercel**, **Backend on Render** (long-lived WebSocket / Socket.io support), and **Database on Render PostgreSQL / Supabase / Neon**.

---

## 1. Provision PostgreSQL Database

Create a managed PostgreSQL 16 database on **Render PostgreSQL**, **Supabase**, or **Neon**, and copy the connection string:

```text
postgresql://USER:PASSWORD@HOST:5432/mentordesk?sslmode=require
```

---

## 2. Deploy Backend to Render (Web Service)

1. Push the repository to GitHub.
2. In Render, click **New → Web Service** and connect your repository.
3. Configure service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**:
     ```bash
     npm install && npx prisma generate && npm run build
     ```
   - **Start Command**:
     ```bash
     npx prisma db push && npm start
     ```
     *(No demo/temporary users are created—your production database starts clean.)*
4. Add **Environment Variables** in Render (or deploy directly using the root [render.yaml](../render.yaml) Blueprint):
   - `NODE_ENV=production`
   - `PORT=4000` (or let Render inject `PORT` automatically)
   - `DATABASE_URL=<your-managed-postgres-connection-string>`
   - `JWT_SECRET=<generate-a-strong-random-secret-at-least-32-chars>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_ORIGIN=https://your-app.vercel.app,https://*.vercel.app` *(update with your exact Vercel domain after step 3!)*
   - `FRONTEND_URL=https://your-app.vercel.app` *(used to generate Forgot Password email links)*
   - `RATE_LIMIT_WINDOW_MS=900000`
   - `RATE_LIMIT_MAX_AUTH=20`
   - `RATE_LIMIT_MAX_API=120`
   - **For Forgot Password emails** (set either Resend **or** SMTP):
     - `RESEND_API_KEY=re_...` and `SMTP_FROM=MentorDesk <no-reply@yourdomain.com>`
     - **Or** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
5. Verify your deployed backend health endpoint:
   `https://your-backend.onrender.com/api/health` → `{"status":"ok","database":"connected"}`

---

## 3. Deploy Frontend to Vercel

1. In Vercel, click **Add New → Project** and import your GitHub repository.
2. Configure project settings:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Next.js`
   - **Build Command**: `npm run build`
   - *(Includes [frontend/vercel.json](../frontend/vercel.json) with strict security headers and WebRTC camera/mic `Permissions-Policy`.)*
3. Add **Environment Variables** in Vercel:
   - `NEXT_PUBLIC_API_URL=https://your-backend.onrender.com`
   - `NEXT_PUBLIC_SOCKET_URL=https://your-backend.onrender.com`
   - `NEXT_PUBLIC_ICE_SERVERS=[{"urls":"stun:stun.l.google.com:19302"},{"urls":"stun:stun1.l.google.com:19302"}]`
     *(For strict corporate NAT/firewall traversal in production, append a TURN server object `{ "urls": "turn:...", "username": "...", "credential": "..." }` to this JSON array.)*
4. Deploy and copy your live Vercel domain (e.g. `https://mentordesk.vercel.app`).
5. Go back to **Render → Environment** and set `CLIENT_ORIGIN=https://mentordesk.vercel.app,https://your-preview-domain.vercel.app`, then restart/redeploy the Render service.

---

## 4. Post-Deployment Verification Checklist

- [ ] `GET https://your-backend.onrender.com/api/health` returns `database: "connected"`.
- [ ] Sign up as a **Mentor** on Vercel, create a session, and copy the `/join/...` invite link.
- [ ] Open an Incognito browser window, register as a **Student**, and open the invite link.
- [ ] Verify typing in Monaco Editor syncs live between both windows, chat messages save across refresh, and WebRTC prompts for camera/mic over HTTPS.
