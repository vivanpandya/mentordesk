# MentorDesk Web Client

Next.js 16 App Router client for 1-on-1 mentorship workspaces, integrating Monaco Editor collaboration, isolated Web Worker JS/TS execution, Socket.io state synchronization, and WebRTC peer media streams.

## Application Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Product overview and animated studio preview |
| `/login` | Public | Credential sign-in (`MENTOR` / `STUDENT`) |
| `/register` | Public | Account creation with role selector and password policy validation |
| `/forgot-password` | Public | Password recovery request workflow |
| `/reset-password` | Public | Single-use token password reset screen |
| `/dashboard` | Authenticated | Session directory, status filtering, and room management |
| `/profile` | Authenticated | Profile settings and authenticated password updates |
| `/join/[inviteCode]` | Authenticated | 1-on-1 room verification and invite claim flow |
| `/session/[id]` | Session Member | Live studio (Monaco editor, WebRTC video, chat, snapshots) |

## Verification Scripts

- `npm run dev` — Development server on port `3000` with API/Socket rewrites
- `npm run build` — Production Turbopack build
- `npm run lint` — ESLint (`eslint-config-next` core-web-vitals + TypeScript)
