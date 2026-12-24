# Database Schema & ER Diagram

MentorDesk uses PostgreSQL with six normalized tables managed via Prisma ORM (`backend/prisma/schema.prisma`).

## Entity-Relationship Diagram

```mermaid
erDiagram
  users ||--|| profiles : "has 1-to-1"
  users ||--o{ password_reset_tokens : "requests"
  users ||--o{ sessions : "mentors (mentor_id)"
  users ||--o{ sessions : "joins (student_id)"
  users ||--o{ messages : "sends (sender_id)"
  users ||--o{ code_snapshots : "authors (author_id)"
  sessions ||--o{ messages : "contains"
  sessions ||--o{ code_snapshots : "captures"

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
    string avatar_url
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
    timestamp scheduled_at
    timestamp started_at
    timestamp expires_at
    timestamp ended_at
    timestamp created_at
    timestamp updated_at
  }

  messages {
    uuid id PK
    uuid session_id FK
    uuid sender_id FK "nullable for SYSTEM"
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

## Indexing & Constraints

- **`users.email`**: Unique index for authentication lookup.
- **`password_reset_tokens(token_hash, user_id, expires_at)`**: Unique hash lookup plus composite expiry/user indexes with `ON DELETE CASCADE`.
- **`profiles.user_id`**: Unique foreign key (`ON DELETE CASCADE`) enforcing 1-to-1 profile integrity.
- **`sessions.invite_code`**: Unique index for invite link resolution (`/join/[inviteCode]`).
- **`sessions(mentor_id)`, `sessions(student_id)`, `sessions(status)`**: Indexed for dashboard filtering and timeout worker queries.
- **`messages(session_id, created_at)`** & **`code_snapshots(session_id, created_at)`**: Composite indexes for chronological room history loading.
