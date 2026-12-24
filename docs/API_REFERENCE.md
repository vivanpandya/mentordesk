# API & Real-Time Event Reference

Base URL (local): `http://localhost:4000`

Authenticated routes require `Authorization: Bearer <jwt>` (or `mentordesk_token` cookie).

---

## REST Endpoints

### Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies Express + PostgreSQL connectivity |

### Authentication & Profile
| Method | Endpoint | Auth | Body / Behavior |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ email, password, fullName, role: "MENTOR" \| "STUDENT", headline?, skills? }` → `201 { token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → `200 { token, user }` |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` — generates 15m single-use SHA-256 reset token and sends email |
| `POST` | `/api/auth/reset-password` | Public | `{ token, password }` — validates token and updates password hash |
| `POST` | `/api/auth/change-password` | Required | `{ currentPassword, newPassword }` — updates password for signed-in Mentor or Student |
| `POST` | `/api/auth/logout` | Public | Clears auth cookie |
| `GET` | `/api/auth/me` | Required | Returns authenticated `{ user }` + profile |
| `PUT` | `/api/auth/profile` | Required | Updates `{ fullName, headline, bio, skills, timezone, githubUrl }` |

### Session Management
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/sessions` | Required | Lists mentor's created or student's joined sessions (`?status=ACTIVE\|SCHEDULED\|ENDED\|EXPIRED`) |
| `POST` | `/api/sessions` | `MENTOR` | Creates private 1-on-1 session (`{ title, topic?, language, durationMinutes, scheduledAt?, startImmediately? }`) |
| `GET` | `/api/sessions/:idOrCode` | Required | Fetches session by UUID or invite code (students can preview open rooms before joining) |
| `POST` | `/api/sessions/join` | Required | `{ inviteCode }` — enforces 1-on-1 room capacity (`403 SESSION_FULL` if claimed by another student) |
| `POST` | `/api/sessions/:id/start` | `MENTOR` | Activates scheduled room and starts countdown timer |
| `POST` | `/api/sessions/:id/extend` | `MENTOR` | `{ minutes }` (5–60) extends active `expiresAt` |
| `POST` | `/api/sessions/:id/end` | `MENTOR` | Marks session `ENDED`, saves final snapshot, notifies room |
| `DELETE` | `/api/sessions/:id` | `MENTOR` | Deletes a session owned by the mentor |
| `GET` | `/api/sessions/:id/messages` | Member | Chronological chat history (`TEXT`, `CODE_SNIPPET`, `SYSTEM`) |
| `GET` | `/api/sessions/:id/snapshots` | Member | Saved code snapshots newest-first |
| `POST` | `/api/sessions/:id/snapshots` | Member | `{ label, language, code }` creates a named checkpoint |
| `POST` | `/api/sessions/:id/snapshots/:snapshotId/restore` | Member | Restores snapshot into shared editor and broadcasts `code:sync` |

---

## Socket.io Events

Handshake requires `auth: { token: "<jwt>" }`.

### Client → Server
- `session:join` `{ sessionId, audioEnabled?, videoEnabled? }`
- `session:leave` `{ sessionId }`
- `code:change` `{ sessionId, code, language?, version }`
- `language:change` `{ sessionId, language }`
- `cursor:change` `{ sessionId, position: { lineNumber, column }, selection? }`
- `chat:send` `{ sessionId, content, type?: "TEXT" | "CODE_SNIPPET", language? }`
- `chat:typing` `{ sessionId, isTyping }`
- `webrtc:ready` `{ sessionId }`
- `webrtc:offer` `{ sessionId, sdp }`
- `webrtc:answer` `{ sessionId, sdp }`
- `webrtc:ice-candidate` `{ sessionId, candidate }`
- `webrtc:media-state` `{ sessionId, audioEnabled, videoEnabled }`

### Server → Client
- `session:state` `{ session, currentCode, language, participants, version }`
- `session:updated` `{ session }`
- `session:ended` `{ session }`
- `session:timeout` `{ session }`
- `room:presence` `{ participants }`
- `peer:joined` `{ userId, role, fullName }`
- `peer:left` `{ userId, role, fullName }`
- `code:sync` `{ code, language, version, updatedBy }`
- `language:sync` `{ language, updatedBy }`
- `cursor:sync` `{ userId, fullName, role, position, selection }`
- `chat:new` `{ message }`
- `chat:typing` `{ userId, fullName, isTyping }`
- `snapshot:created` `{ snapshot }`
- `webrtc:peer-ready` `{ userId, role, fullName }`
- `webrtc:offer` `{ fromUserId, fromRole, fromName, sdp }`
- `webrtc:answer` `{ fromUserId, fromRole, fromName, sdp }`
- `webrtc:ice-candidate` `{ fromUserId, candidate }`
- `webrtc:media-state` `{ userId, audioEnabled, videoEnabled }`
