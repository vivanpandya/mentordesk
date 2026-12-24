# REST API & Socket.io Protocol Reference

Authenticated endpoints accept either `Authorization: Bearer <jwt>` or the `HttpOnly` `mentordesk_token` cookie. All request bodies are schema-validated via Zod (`400 VALIDATION_ERROR` on invalid input, `429 RATE_LIMITED` when rate caps trigger).

---

## REST Endpoints

### Health

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `200` `{ status: "ok", service, database: "connected", timestamp }` or `503` |

### Authentication & Credentials (`/api/auth/*`)

Protected by `authRateLimiter` (`20 requests / 15m` per IP). Passwords require `>= 8` characters with at least one ASCII letter and one digit.

| Method | Path | Auth | Request / Response Summary |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ email, password, fullName, role: "MENTOR" \| "STUDENT", headline?, skills? }` → `201 { token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → `200 { token, user }` (`401 INVALID_CREDENTIALS` on mismatch) |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` → `200 { ok, message }` (issues 15m SHA-256 single-use token; `502 EMAIL_DELIVERY_FAILED` on transport error; `503 EMAIL_NOT_CONFIGURED` in production without mail config) |
| `POST` | `/api/auth/reset-password` | Public | `{ token, password }` → `200 { ok, message }` (atomic password update + single-use token consumption) |
| `POST` | `/api/auth/change-password` | Required | `{ currentPassword, newPassword }` → `200 { ok, message }` |
| `POST` | `/api/auth/logout` | Public | Clears `mentordesk_token` cookie (`200 { ok: true }`) |
| `GET` | `/api/auth/me` | Required | Returns `{ user }` with associated profile record |
| `PUT` | `/api/auth/profile` | Required | Updates `{ fullName, headline, bio, skills, timezone, githubUrl }` → `200 { user }` |

### Session & Snapshot Management (`/api/sessions/*`)

Session mutations enforce `sessionMutationLimiter` (`30 requests / 5m` per IP).

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/sessions` | Member | Lists mentor's created or student's enrolled rooms (`?status=ACTIVE\|SCHEDULED\|ENDED\|EXPIRED`); auto-expires overdue rooms |
| `POST` | `/api/sessions` | `MENTOR` | Creates 1-on-1 room (`{ title, topic?, language, durationMinutes, scheduledAt?, starterCode?, startImmediately? }`) with unique `md-xxxxxx` invite code |
| `GET` | `/api/sessions/:idOrCode` | Authenticated | Fetches room by UUID or invite code; open unjoined invites omit `currentCode` until joined |
| `POST` | `/api/sessions/join` | `STUDENT` / Owner | `{ inviteCode }` — binds one student (`403 SESSION_FULL` if already occupied by another student) |
| `POST` | `/api/sessions/:id/start` | `MENTOR` (owner) | Activates a `SCHEDULED` session and computes `expiresAt` |
| `POST` | `/api/sessions/:id/extend` | `MENTOR` (owner) | `{ minutes }` (`5`–`60`) extends active `expiresAt` and broadcasts `session:updated` |
| `POST` | `/api/sessions/:id/end` | `MENTOR` (owner) | Transitions session to `ENDED`, writes final snapshot, notifies room (`session:ended`) |
| `DELETE` | `/api/sessions/:id` | `MENTOR` (owner) | Deletes owned session record and cascades child messages/snapshots |
| `GET` | `/api/sessions/:id/messages` | Member | Returns chronological `TEXT`, `CODE_SNIPPET`, and `SYSTEM` room messages |
| `GET` | `/api/sessions/:id/snapshots` | Member | Returns saved `code_snapshots` newest-first |
| `POST` | `/api/sessions/:id/snapshots` | Member | `{ label, language, code }` creates a named checkpoint (`201`) and emits `snapshot:created` |
| `POST` | `/api/sessions/:id/snapshots/:snapshotId/restore` | Member | Restores snapshot code/language into active editor and broadcasts `code:sync` |

---

## Socket.io Real-Time Protocol

Connections authenticate during handshake via `socket.handshake.auth.token` or `Authorization: Bearer <jwt>`. Payload ceiling is `256 KB`.

### Client → Server Events

| Event | Payload | Rate Limit |
| --- | --- | --- |
| `session:join` | `{ sessionId, audioEnabled?, videoEnabled? }` | Verified against DB membership |
| `session:leave` | `{ sessionId }` | Flushes debounced code write & updates presence |
| `code:change` | `{ sessionId, code, language?, version }` | `50 events / 2s` (max `200,000` chars) |
| `language:change` | `{ sessionId, language }` | `12 events / 5s` |
| `cursor:change` | `{ sessionId, position, selection? }` | `40 events / 2s` |
| `chat:send` | `{ sessionId, content, type?, language? }` | `25 events / 15s` (max `8,000` chars) |
| `chat:typing` | `{ sessionId, isTyping }` | Room broadcast |
| `webrtc:ready` | `{ sessionId }` | Signals peer readiness |
| `webrtc:offer` | `{ sessionId, sdp }` | Relayed to room peer |
| `webrtc:answer` | `{ sessionId, sdp }` | Relayed to room peer |
| `webrtc:ice-candidate` | `{ sessionId, candidate }` | Relayed to room peer |
| `webrtc:media-state` | `{ sessionId, audioEnabled, videoEnabled }` | Syncs mic/cam presence badges |

### Server → Client Events

| Event | Payload |
| --- | --- |
| `session:state` | `{ session, currentCode, language, participants, version }` |
| `session:updated` | `{ session }` |
| `session:ended` | `{ session }` |
| `session:timeout` | `{ session }` |
| `session:readonly` | `{ message }` |
| `room:presence` | `{ participants }` |
| `peer:joined` / `peer:left` | `{ userId, role, fullName }` |
| `code:sync` | `{ code, language, version, updatedBy }` |
| `language:sync` | `{ language, updatedBy }` |
| `cursor:sync` | `{ userId, fullName, role, position, selection }` |
| `chat:new` | `{ message }` |
| `chat:typing` | `{ userId, fullName, isTyping }` |
| `snapshot:created` | `{ snapshot }` |
| `webrtc:peer-ready` | `{ userId, role, fullName }` |
| `webrtc:offer` / `webrtc:answer` | `{ fromUserId, fromRole, fromName, sdp }` |
| `webrtc:ice-candidate` | `{ fromUserId, candidate }` |
| `webrtc:media-state` | `{ userId, audioEnabled, videoEnabled }` |
