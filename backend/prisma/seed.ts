import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, SessionStatus, UserRole, MessageType } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Development fixture seed script.
 * Execution is blocked when NODE_ENV === 'production' and requires an explicit
 * `--demo` flag or `ALLOW_DEMO_SEED=true`.
 */
const allowDemoSeed =
  process.env.NODE_ENV !== 'production' &&
  (process.env.ALLOW_DEMO_SEED === 'true' || process.argv.includes('--demo'));

const STARTER_TS_CODE = `// Async Queue & Concurrency Sample

type Task<T> = () => Promise<T>;

export class AsyncBatchRunner {
  private concurrency: number;
  private running = 0;
  private queue: Array<() => void> = [];

  constructor(concurrency = 2) {
    this.concurrency = concurrency;
  }

  async run<T>(task: Task<T>): Promise<T> {
    if (this.running >= this.concurrency) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.running++;
    try {
      return await task();
    } finally {
      this.running--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

async function demo() {
  const runner = new AsyncBatchRunner(2);
  const jobs = [1, 2, 3, 4].map((id) =>
    runner.run(async () => {
      await new Promise((r) => setTimeout(r, 80));
      console.log("Completed job:", id);
      return id * 10;
    })
  );
  const results = await Promise.all(jobs);
  console.log("All results:", results);
}

demo();
`;

const STARTER_PYTHON_CODE = `# Completed Session: Two-Pointer & Sliding Window Patterns
def longest_unique_substring(s: str) -> int:
    seen: dict[str, int] = {}
    left = 0
    best = 0

    for right, ch in enumerate(s):
        if ch in seen and seen[ch] >= left:
            left = seen[ch] + 1
        seen[ch] = right
        best = max(best, right - left + 1)

    return best


if __name__ == "__main__":
    print(longest_unique_substring("abcabcbb"))  # 3
    print(longest_unique_substring("pwwkew"))    # 3
`;

async function main() {
  if (!allowDemoSeed) {
    console.log(
      'Demo seeding skipped (production-safe). Pass ALLOW_DEMO_SEED=true or --demo in development only if sample data is needed.'
    );
    return;
  }

  const passwordHash = await bcrypt.hash('MentorDesk123!', 10);

  const mentor = await prisma.user.upsert({
    where: { email: 'mentor@mentordesk.dev' },
    update: {},
    create: {
      email: 'mentor@mentordesk.dev',
      passwordHash,
      role: UserRole.MENTOR,
      profile: {
        create: {
          fullName: 'Dr. Elena Rostova',
          headline: 'Staff Frontend & Distributed Systems Mentor',
          bio: '10+ years architecting real-time web applications, TypeScript platforms, and mentoring engineers into senior roles.',
          skills: ['TypeScript', 'React', 'Next.js', 'Node.js', 'WebRTC', 'PostgreSQL'],
          timezone: 'America/Los_Angeles',
          githubUrl: 'https://github.com/mentordesk-demo',
        },
      },
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@mentordesk.dev' },
    update: {},
    create: {
      email: 'student@mentordesk.dev',
      passwordHash,
      role: UserRole.STUDENT,
      profile: {
        create: {
          fullName: 'Aarav Mehta',
          headline: 'Full-Stack Engineering Fellow',
          bio: 'Building real-time collaborative apps and mastering system design & TypeScript.',
          skills: ['JavaScript', 'React', 'Python', 'SQL'],
          timezone: 'Asia/Kolkata',
          githubUrl: 'https://github.com/aarav-demo',
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'alex@mentordesk.dev' },
    update: {},
    create: {
      email: 'alex@mentordesk.dev',
      passwordHash,
      role: UserRole.STUDENT,
      profile: {
        create: {
          fullName: 'Alex Rivera',
          headline: 'Computer Science Senior',
          bio: 'Preparing for backend & algorithms interviews.',
          skills: ['Python', 'Go', 'PostgreSQL'],
          timezone: 'America/New_York',
        },
      },
    },
  });

  const now = new Date();
  const expiresActive = new Date(now.getTime() + 60 * 60 * 1000);

  const liveSession = await prisma.session.upsert({
    where: { inviteCode: 'md-ts-live' },
    update: {},
    create: {
      inviteCode: 'md-ts-live',
      title: 'Async Concurrency & TypeScript Patterns',
      topic: 'Concurrency queues, type safety, and live debugging',
      mentorId: mentor.id,
      studentId: student.id,
      status: SessionStatus.ACTIVE,
      language: 'typescript',
      currentCode: STARTER_TS_CODE,
      durationMinutes: 60,
      scheduledAt: now,
      startedAt: now,
      expiresAt: expiresActive,
    },
  });

  const openInviteSession = await prisma.session.upsert({
    where: { inviteCode: 'md-open-room' },
    update: {},
    create: {
      inviteCode: 'md-open-room',
      title: 'Open Office Hours: React & API Architecture',
      topic: 'Bring a component or API challenge to pair on',
      mentorId: mentor.id,
      studentId: null,
      status: SessionStatus.SCHEDULED,
      language: 'javascript',
      currentCode: `// Open Office Hours Starter\nfunction greetMentee(name) {\n  return \`Welcome to MentorDesk, \${name}!\`;\n}\n\nconsole.log(greetMentee("Developer"));\n`,
      durationMinutes: 45,
      scheduledAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
    },
  });

  const pastStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const pastEnd = new Date(pastStart.getTime() + 50 * 60 * 1000);

  const completedSession = await prisma.session.upsert({
    where: { inviteCode: 'md-py-algo' },
    update: {},
    create: {
      inviteCode: 'md-py-algo',
      title: 'Sliding Window & Hash Map Mastery',
      topic: 'Algorithms & Python complexity analysis',
      mentorId: mentor.id,
      studentId: student.id,
      status: SessionStatus.ENDED,
      language: 'python',
      currentCode: STARTER_PYTHON_CODE,
      durationMinutes: 50,
      scheduledAt: pastStart,
      startedAt: pastStart,
      expiresAt: new Date(pastStart.getTime() + 50 * 60 * 1000),
      endedAt: pastEnd,
    },
  });

  const existingMsgCount = await prisma.message.count({
    where: { sessionId: liveSession.id },
  });

  if (existingMsgCount === 0) {
    await prisma.message.createMany({
      data: [
        {
          sessionId: liveSession.id,
          senderId: null,
          type: MessageType.SYSTEM,
          content: 'Session started by Dr. Elena Rostova (60m time-bound room).',
        },
        {
          sessionId: liveSession.id,
          senderId: mentor.id,
          type: MessageType.TEXT,
          content: 'Welcome! Take a look at AsyncBatchRunner in the editor — try clicking Run JS/TS to inspect the execution order.',
        },
        {
          sessionId: liveSession.id,
          senderId: student.id,
          type: MessageType.TEXT,
          content: 'Got it! Should we also handle task cancellation or timeout inside the queue?',
        },
      ],
    });
  }

  const existingPastSnapCount = await prisma.codeSnapshot.count({
    where: { sessionId: completedSession.id },
  });

  if (existingPastSnapCount === 0) {
    await prisma.codeSnapshot.createMany({
      data: [
        {
          sessionId: liveSession.id,
          authorId: mentor.id,
          label: 'Initial AsyncBatchRunner template',
          language: 'typescript',
          code: STARTER_TS_CODE,
        },
        {
          sessionId: completedSession.id,
          authorId: mentor.id,
          label: 'Final O(n) sliding window solution',
          language: 'python',
          code: STARTER_PYTHON_CODE,
        },
      ],
    });

    await prisma.message.createMany({
      data: [
        {
          sessionId: completedSession.id,
          senderId: null,
          type: MessageType.SYSTEM,
          content: 'Session created and joined by Aarav Mehta.',
        },
        {
          sessionId: completedSession.id,
          senderId: mentor.id,
          type: MessageType.CODE_SNIPPET,
          language: 'python',
          content: 'if ch in seen and seen[ch] >= left:\n    left = seen[ch] + 1',
        },
        {
          sessionId: completedSession.id,
          senderId: null,
          type: MessageType.SYSTEM,
          content: 'Session ended cleanly. Final snapshot preserved.',
        },
      ],
    });
  }

  console.log('Seeded MentorDesk database:', {
    mentor: mentor.email,
    student: student.email,
    sessions: [liveSession.inviteCode, openInviteSession.inviteCode, completedSession.inviteCode],
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
