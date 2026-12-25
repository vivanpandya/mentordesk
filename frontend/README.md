# MentorDesk Web Client

Next.js 16 App Router client for 1-on-1 mentorship workspaces, structured in modular feature-sliced layers integrating Monaco Editor collaboration, an isolated Web Worker JS/TS sandbox, Socket.io state synchronization, and WebRTC peer media streams.

## Source Architecture

- `src/app/` — Thin App Router entry routes (`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/profile`, `/join/[inviteCode]`, `/session/[id]`)
- `src/features/` — Domain UI modules (`landing/`, `auth/`, `sessions/`, `studio/` + `useWebRtcCall`)
- `src/components/ui/` — Shared UI primitives (`Navbar`, `AvatarBadge`, `StatusBadge`, `PasswordStrengthMeter`)
- `src/store/` — Context stores & studio state hooks (`auth.store.tsx`, `toast.store.tsx`, `studio.store.ts`)
- `src/auth/` — Password policy evaluation & redirect route guards
- `src/workers/` — Isolated Blob Web Worker script builder and timeout policy
- `src/lib/` — Modular API client (`api/*`), Socket.io connection helper, ICE server parser, sandbox runner
- `src/types/` — Shared frontend TypeScript contracts
- `tests/` — Unit (`tests/unit/`) and React Testing Library component integration (`tests/integration/`) suites

## Verification Scripts

- `npm run dev` — Development server on port `3000` with API/Socket rewrites
- `npm run build` — Production Turbopack build
- `npm run lint` — ESLint (`eslint-config-next` core-web-vitals + TypeScript)
- `npm run test:unit` — Unit tests for helpers, ICE discovery, sandbox worker, and API client
- `npm run test:integration` — Component integration tests using Testing Library & Vitest
- `npm test` — Runs complete frontend Vitest test suite
