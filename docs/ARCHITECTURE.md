# System Architecture

## High-Level Overview

MentorDesk separates the client interface (**Next.js** deployed on Vercel) from the stateful API, WebSocket hub, and database (**Express + Socket.io + PostgreSQL** deployed on Render/Railway).

```mermaid
flowchart LR
  subgraph Clients["Browser Clients (1-on-1)"]
    M["Mentor Browser\nNext.js + Monaco + WebRTC"]
    S["Student Browser\nNext.js + Monaco + WebRTC"]
  end

  subgraph Backend["Node.js Backend (Express + Socket.io)"]
    REST["REST API\n/api/auth/* & /api/sessions/*"]
    SOCK["Socket.io Server\nJWT Handshake & Room Sync"]
    TIMER["Session Timeout Worker\nTime-Bound Enforcement"]
  end

  subgraph Data["Persistence & ICE"]
    PG[("PostgreSQL\nPrisma ORM")]
    STUN["Public STUN Servers\nstun.l.google.com:19302"]
  end

  M <-->|"HTTPS / Bearer JWT"| REST
  S <-->|"HTTPS / Bearer JWT"| REST
  M <-->|"WSS / Socket.io"| SOCK
  S <-->|"WSS / Socket.io"| SOCK
  M <-->|"WebRTC Media P2P"| S
  M -.->|"ICE Discovery"| STUN
  S -.->|"ICE Discovery"| STUN
  REST <--> PG
  SOCK <--> PG
  TIMER --> PG
```

---

## Real-Time Collaboration & WebRTC Signaling Flow

```mermaid
sequenceDiagram
  autonumber
  participant Mentor as Mentor Client
  participant Server as Express + Socket.io
  participant DB as PostgreSQL
  participant Student as Student Client

  Mentor->>Server: POST /api/sessions (create room)
  Server->>DB: Insert session + starter snapshot
  Server-->>Mentor: 201 { inviteCode }

  Student->>Server: POST /api/sessions/join { inviteCode }
  Server->>DB: Bind studentId + activate session
  Server-->>Student: 200 { session }
  Server-->>Mentor: socket emit session:updated & chat:new

  Mentor->>Server: socket emit session:join (JWT verified)
  Student->>Server: socket emit session:join (JWT verified)
  Server-->>Mentor: session:state + room:presence
  Server-->>Student: session:state + room:presence

  Note over Mentor,Student: Shared Code Sync (Throttled 150ms, Last-Write-Wins)
  Mentor->>Server: code:change { code, version }
  Server-->>Student: code:sync { code, version }
  Server->>DB: Debounced persist (400ms) -> sessions.current_code

  Note over Mentor,Student: 1-on-1 WebRTC Negotiation (Mentor = initiator, Student = polite)
  Student->>Server: webrtc:ready
  Server-->>Mentor: webrtc:peer-ready
  Mentor->>Server: webrtc:offer (SDP)
  Server-->>Student: webrtc:offer
  Student->>Server: webrtc:answer (SDP)
  Server-->>Mentor: webrtc:answer
  Mentor->>Server: webrtc:ice-candidate
  Student->>Server: webrtc:ice-candidate
```

---

## Key Architectural Decisions

1. **Last-Write-Wins Editor Synchronization (No CRDT Overhead)**
   - Keystrokes are throttled client-side (`150ms`) and tagged with monotonic timestamps (`version`).
   - Loop suppression (`isApplyingRemoteRef`) ensures incoming `code:sync` events update Monaco without re-emitting changes.
   - Server debounces writes (`400ms`) and flushes pending edits on disconnect or session end, guaranteeing page refreshes always restore the latest code.

2. **Strict 1-on-1 Access Control**
   - Every Socket.io connection is verified in `io.use()` using the same JWT secret as REST routes.
   - Joining a room verifies `session.mentorId === user.id || session.studentId === user.id`.
   - Once one student claims an invite code, subsequent third-party students receive `403 SESSION_FULL`.

3. **Glare-Free WebRTC Negotiation**
   - The Mentor acts as deterministic offer initiator and impolite peer; the Student acts as polite peer (rolling back colliding local offers).
   - Remote ICE candidates arriving before `setRemoteDescription` are buffered in memory and flushed right after SDP negotiation.
   - Missing or denied camera/mic permissions automatically degrade to audio-only or receive-only mode without interrupting code collaboration or chat.
