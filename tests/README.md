# MentorDesk Test Suite Architecture

All automated tests are organized into separated **Unit** and **Integration** suites across both packages:

```text
├── backend/tests/
│   ├── unit/                 # Pure logic: JWT, CORS wildcard hardening, SMTP normalization,
│   │                         # starter templates, invite code normalization, Zod validators, rate guards
│   └── integration/          # End-to-end PostgreSQL + Express + Socket.io API, auth/reset & signaling
└── frontend/tests/
    ├── setup.ts              # Testing Library & jsdom DOM environment setup
    ├── unit/                 # Utilities, password strength policy, ICE config, Web Worker sandbox, API client
    └── integration/          # React component flows (Auth views, CreateSessionModal, ChatPane, SnapshotsDrawer, VideoCallPane)
```

## Running Tests

```bash
# Run all unit tests (Backend + Frontend)
npm run test:unit

# Run all integration tests (Backend API/Socket + Frontend Components)
npm run test:integration

# Run complete verification suite (Unit + Integration + Next.js ESLint)
npm test
```
