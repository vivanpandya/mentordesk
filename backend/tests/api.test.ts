import http from 'http';
import request from 'supertest';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createRealtimeServer } from '../src/socket';
import { prisma } from '../src/lib/prisma';
import { extractEmailAddress, resolveSmtpOptions } from '../src/lib/mailer';

describe('MentorDesk End-to-End Backend API & Realtime Suite', () => {
  let httpServer: http.Server;
  let baseUrl: string;
  let mentorToken = '';
  let student1Token = '';
  let student2Token = '';
  let createdSessionId = '';
  let createdInviteCode = '';

  const testRunId = Date.now();
  const mentorEmail = `mentor-${testRunId}@test.mentordesk.dev`;
  const student1Email = `student1-${testRunId}@test.mentordesk.dev`;
  const student2Email = `student2-${testRunId}@test.mentordesk.dev`;

  beforeAll(async () => {
    await prisma.$connect();
    const app = createApp();
    httpServer = http.createServer(app);
    const io = createRealtimeServer(httpServer);
    app.set('io', io);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    // Cleanup synthetic test records
    if (createdSessionId) {
      await prisma.session.deleteMany({ where: { id: createdSessionId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [mentorEmail, student1Email, student2Email] } },
    });

    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    await prisma.$disconnect();
  });

  it('GET /api/health confirms PostgreSQL connection and security headers', async () => {
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  it('registers Mentor and two Students and verifies auth + profile update', async () => {
    // Reject weak password missing digits
    const weakRes = await request(baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'PasswordOnly',
      fullName: 'Weak Password User',
      role: 'MENTOR',
    });
    expect(weakRes.status).toBe(400);

    const mentorRes = await request(baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'Password123!',
      fullName: 'Test Mentor',
      role: 'MENTOR',
      skills: ['TypeScript', 'Next.js'],
    });
    expect(mentorRes.status).toBe(201);
    expect(mentorRes.body.token).toBeTruthy();
    expect(mentorRes.body.user.role).toBe('MENTOR');
    mentorToken = mentorRes.body.token;

    // Duplicate email rejected
    const dupRes = await request(baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'Password123!',
      fullName: 'Duplicate Mentor',
      role: 'MENTOR',
    });
    expect(dupRes.status).toBe(409);

    const s1Res = await request(baseUrl).post('/api/auth/register').send({
      email: student1Email,
      password: 'Password123!',
      fullName: 'Student One',
      role: 'STUDENT',
    });
    expect(s1Res.status).toBe(201);
    student1Token = s1Res.body.token;

    const s2Res = await request(baseUrl).post('/api/auth/register').send({
      email: student2Email,
      password: 'Password123!',
      fullName: 'Student Two',
      role: 'STUDENT',
    });
    expect(s2Res.status).toBe(201);
    student2Token = s2Res.body.token;

    const meRes = await request(baseUrl)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(mentorEmail);

    const profileRes = await request(baseUrl)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        fullName: 'Test Mentor Updated',
        headline: 'Principal Engineer',
        bio: 'Mentoring backend architecture',
        skills: ['TypeScript', 'PostgreSQL', 'WebRTC'],
        timezone: 'UTC',
        githubUrl: 'https://github.com/example',
      });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.user.profile.fullName).toBe('Test Mentor Updated');
  });

  it('enforces role-based session creation and strict 1-on-1 invite joining', async () => {
    // Student cannot create session
    const forbiddenCreate = await request(baseUrl)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Unauthorized Student Room',
        language: 'typescript',
      });
    expect(forbiddenCreate.status).toBe(403);

    // Mentor creates session
    const createRes = await request(baseUrl)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        title: 'Live Socket & WebRTC Review',
        topic: 'Testing real-time sync',
        language: 'typescript',
        durationMinutes: 45,
      });
    expect(createRes.status).toBe(201);
    createdSessionId = createRes.body.session.id;
    createdInviteCode = createRes.body.session.inviteCode;
    expect(createdInviteCode).toMatch(/^md-/);

    // Student 1 joins via invite code
    const join1 = await request(baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ inviteCode: createdInviteCode });
    expect(join1.status).toBe(200);
    expect(join1.body.session.status).toBe('ACTIVE');
    expect(join1.body.joinedAs).toBe('STUDENT');

    // Student 2 blocked from 1-on-1 room
    const join2 = await request(baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ inviteCode: createdInviteCode });
    expect(join2.status).toBe(403);
    expect(join2.body.code).toBe('SESSION_FULL');
  });

  it('syncs code, cursors, chat messages, and WebRTC signaling over authenticated Socket.io', async () => {
    // Unauthenticated socket rejected
    await expect(
      new Promise((resolve, reject) => {
        const unauth = ioc(baseUrl, { transports: ['websocket'], reconnection: false });
        unauth.on('connect', () => {
          unauth.close();
          reject(new Error('Should not connect without token'));
        });
        unauth.on('connect_error', (err) => {
          unauth.close();
          resolve(err.message);
        });
      })
    ).resolves.toMatch(/Authentication token required/i);

    const connectSocket = (token: string) =>
      new Promise<ClientSocket>((resolve, reject) => {
        const s = ioc(baseUrl, {
          auth: { token },
          transports: ['websocket'],
          reconnection: false,
        });
        s.on('connect', () => resolve(s));
        s.on('connect_error', reject);
      });

    const mentorSocket = await connectSocket(mentorToken);
    const studentSocket = await connectSocket(student1Token);

    try {
      await new Promise<void>((resolve, reject) => {
        mentorSocket.emit('session:join', { sessionId: createdSessionId }, (res: { ok: boolean; error?: string }) =>
          res.ok ? resolve() : reject(new Error(res.error))
        );
      });
      await new Promise<void>((resolve, reject) => {
        studentSocket.emit('session:join', { sessionId: createdSessionId }, (res: { ok: boolean; error?: string }) =>
          res.ok ? resolve() : reject(new Error(res.error))
        );
      });

      // Test code sync + DB persistence
      const updatedCode = 'const pairedValue: number = 42;\nconsole.log(pairedValue);\n';
      const syncedCodePromise = new Promise<{ code: string }>((resolve) => {
        studentSocket.once('code:sync', resolve);
      });

      mentorSocket.emit('code:change', {
        sessionId: createdSessionId,
        code: updatedCode,
        language: 'typescript',
        version: Date.now(),
      });

      const synced = await syncedCodePromise;
      expect(synced.code).toBe(updatedCode);

      // Wait for debounced DB flush (400ms)
      await new Promise((r) => setTimeout(r, 650));

      const sessionCheck = await request(baseUrl)
        .get(`/api/sessions/${createdSessionId}`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(sessionCheck.status).toBe(200);
      expect(sessionCheck.body.session.currentCode).toBe(updatedCode);

      // Test cursor sync
      const cursorPromise = new Promise<{ position: { lineNumber: number; column: number } }>((resolve) => {
        mentorSocket.once('cursor:sync', resolve);
      });
      studentSocket.emit('cursor:change', {
        sessionId: createdSessionId,
        position: { lineNumber: 2, column: 10 },
      });
      const cursorEvt = await cursorPromise;
      expect(cursorEvt.position.lineNumber).toBe(2);

      // Test chat message + persistence
      const chatPromise = new Promise<{ message: { content: string; type: string } }>((resolve) => {
        studentSocket.once('chat:new', resolve);
      });
      mentorSocket.emit('chat:send', {
        sessionId: createdSessionId,
        content: 'const x = 42;',
        type: 'CODE_SNIPPET',
        language: 'typescript',
      });
      const chatEvt = await chatPromise;
      expect(chatEvt.message.type).toBe('CODE_SNIPPET');
      expect(chatEvt.message.content).toBe('const x = 42;');

      // Test WebRTC offer relay
      const offerPromise = new Promise<{ sdp: { type: string } }>((resolve) => {
        studentSocket.once('webrtc:offer', resolve);
      });
      mentorSocket.emit('webrtc:offer', {
        sessionId: createdSessionId,
        sdp: { type: 'offer', sdp: 'v=0\r\n' },
      });
      const offerEvt = await offerPromise;
      expect(offerEvt.sdp.type).toBe('offer');
    } finally {
      mentorSocket.close();
      studentSocket.close();
    }
  });

  it('creates/restores snapshots, extends session, lists filtered sessions, and cleanly ends/deletes session', async () => {
    const snapRes = await request(baseUrl)
      .post(`/api/sessions/${createdSessionId}/snapshots`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        label: 'Checkpoint 1',
        language: 'typescript',
        code: 'console.log("checkpoint");',
      });
    expect(snapRes.status).toBe(201);
    const snapshotId = snapRes.body.snapshot.id;

    const listSnaps = await request(baseUrl)
      .get(`/api/sessions/${createdSessionId}/snapshots`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(listSnaps.status).toBe(200);
    expect(listSnaps.body.snapshots.length).toBeGreaterThanOrEqual(2);

    const restoreRes = await request(baseUrl)
      .post(`/api/sessions/${createdSessionId}/snapshots/${snapshotId}/restore`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.code).toBe('console.log("checkpoint");');

    const extendRes = await request(baseUrl)
      .post(`/api/sessions/${createdSessionId}/extend`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ minutes: 15 });
    expect(extendRes.status).toBe(200);
    expect(extendRes.body.session.durationMinutes).toBe(60);

    const listActive = await request(baseUrl)
      .get('/api/sessions?status=ACTIVE')
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(listActive.status).toBe(200);
    expect(listActive.body.sessions.some((s: { id: string }) => s.id === createdSessionId)).toBe(true);

    const endRes = await request(baseUrl)
      .post(`/api/sessions/${createdSessionId}/end`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(endRes.status).toBe(200);
    expect(endRes.body.session.status).toBe('ENDED');

    const delRes = await request(baseUrl)
      .delete(`/api/sessions/${createdSessionId}`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(delRes.status).toBe(200);
    createdSessionId = '';
  });

  it('supports forgot-password, single-use reset-password, and authenticated change-password for Mentor and Student', async () => {
    // Unknown email returns generic 200 without enumeration
    const unknownForgot = await request(baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email: 'does-not-exist@example.com' });
    expect(unknownForgot.status).toBe(200);
    expect(unknownForgot.body.devResetUrl).toBeUndefined();

    // Student requests password reset
    const studentForgot = await request(baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email: student1Email });
    expect(studentForgot.status).toBe(200);
    expect(studentForgot.body.devResetUrl).toContain('/reset-password?token=');

    const resetUrl = new URL(studentForgot.body.devResetUrl);
    const token = resetUrl.searchParams.get('token')!;
    expect(token.length).toBeGreaterThanOrEqual(32);

    // Reject weak reset password
    const weakReset = await request(baseUrl)
      .post('/api/auth/reset-password')
      .send({ token, password: 'OnlyLettersPassword' });
    expect(weakReset.status).toBe(400);

    // Valid reset succeeds
    const validReset = await request(baseUrl)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewStudentPass123!' });
    expect(validReset.status).toBe(200);

    // Token is single-use and cannot be reused
    const reuseReset = await request(baseUrl)
      .post('/api/auth/reset-password')
      .send({ token, password: 'AnotherPass123!' });
    expect(reuseReset.status).toBe(400);

    // Old password rejected, new password succeeds
    const oldLogin = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: student1Email, password: 'Password123!' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: student1Email, password: 'NewStudentPass123!' });
    expect(newLogin.status).toBe(200);

    // Authenticated Mentor change-password validates currentPassword
    const wrongChange = await request(baseUrl)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ currentPassword: 'WrongPassword1!', newPassword: 'MentorUpdated123!' });
    expect(wrongChange.status).toBe(401);

    const okChange = await request(baseUrl)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ currentPassword: 'Password123!', newPassword: 'MentorUpdated123!' });
    expect(okChange.status).toBe(200);

    const mentorNewLogin = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: mentorEmail, password: 'MentorUpdated123!' });
    expect(mentorNewLogin.status).toBe(200);
  });

  it('normalizes Gmail App Passwords, auto-enables SSL on port 465, and resolves default Gmail From header', () => {
    const gmailConfig = resolveSmtpOptions({
      host: ' smtp.gmail.com ',
      port: 465,
      secure: false,
      user: ' mentor@gmail.com ',
      pass: 'abcd efgh ijkl mnop',
      from: 'MentorDesk <no-reply@mentordesk.dev>',
    });

    expect(gmailConfig.host).toBe('smtp.gmail.com');
    expect(gmailConfig.port).toBe(465);
    expect(gmailConfig.secure).toBe(true);
    expect(gmailConfig.user).toBe('mentor@gmail.com');
    expect(gmailConfig.pass).toBe('abcdefghijklmnop');
    expect(gmailConfig.from).toBe('MentorDesk <mentor@gmail.com>');

    const relayConfig = resolveSmtpOptions({
      host: 'mail.smtp2go.com',
      port: 2525,
      secure: false,
      user: 'relay-user',
      pass: ' relay-secret ',
      from: 'MentorDesk <support@example.org>',
    });

    expect(relayConfig.secure).toBe(false);
    expect(relayConfig.pass).toBe('relay-secret');
    expect(relayConfig.from).toBe('MentorDesk <support@example.org>');

    expect(extractEmailAddress('MentorDesk <care.stackdesk@gmail.com>')).toBe(
      'care.stackdesk@gmail.com'
    );
    expect(extractEmailAddress('no-reply@mentordesk.dev')).toBe('no-reply@mentordesk.dev');
  });
});
