import request from 'supertest';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { IntegrationTestContext, startIntegrationServer } from './testServer';

describe('Realtime Collaboration & WebRTC Signaling Socket.io (Integration)', () => {
  let ctx: IntegrationTestContext;
  let mentorToken = '';
  let studentToken = '';
  let sessionId = '';

  const runId = `sock-${Date.now()}`;
  const mentorEmail = `${runId}-mentor@test.mentordesk.dev`;
  const studentEmail = `${runId}-student@test.mentordesk.dev`;

  beforeAll(async () => {
    ctx = await startIntegrationServer();

    const mRes = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'Password123!',
      fullName: 'Socket Mentor',
      role: 'MENTOR',
    });
    mentorToken = mRes.body.token;

    const sRes = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: studentEmail,
      password: 'Password123!',
      fullName: 'Socket Student',
      role: 'STUDENT',
    });
    studentToken = sRes.body.token;

    const roomRes = await request(ctx.baseUrl)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        title: 'Realtime Studio Room',
        language: 'typescript',
        durationMinutes: 45,
        startImmediately: true,
      });
    sessionId = roomRes.body.session.id;

    await request(ctx.baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ inviteCode: roomRes.body.session.inviteCode });
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.session.deleteMany({ where: { id: sessionId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [mentorEmail, studentEmail] } },
    });
    await ctx.close();
  });

  it('rejects unauthenticated sockets and synchronizes code, language, cursors, chat, and WebRTC signaling', async () => {
    await expect(
      new Promise((resolve, reject) => {
        const unauth = ioc(ctx.baseUrl, { transports: ['websocket'], reconnection: false });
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
        const client = ioc(ctx.baseUrl, {
          auth: { token },
          transports: ['websocket'],
          reconnection: false,
        });
        client.on('connect', () => resolve(client));
        client.on('connect_error', reject);
      });

    const mentorSocket = await connectSocket(mentorToken);
    const studentSocket = await connectSocket(studentToken);

    try {
      await Promise.all([
        new Promise<void>((resolve, reject) => {
          mentorSocket.emit('session:join', { sessionId }, (res: { ok: boolean; error?: string }) =>
            res.ok ? resolve() : reject(new Error(res.error))
          );
        }),
        new Promise<void>((resolve, reject) => {
          studentSocket.emit(
            'session:join',
            { sessionId },
            (res: { ok: boolean; error?: string }) =>
              res.ok ? resolve() : reject(new Error(res.error))
          );
        }),
      ]);

      // Live editor sync + debounced PostgreSQL persistence
      const updatedCode = 'const pairedValue: number = 42;\nconsole.log(pairedValue);\n';
      const syncedCodePromise = new Promise<{ code: string }>((resolve) => {
        studentSocket.once('code:sync', resolve);
      });

      mentorSocket.emit('code:change', {
        sessionId,
        code: updatedCode,
        language: 'typescript',
        version: Date.now(),
      });

      const synced = await syncedCodePromise;
      expect(synced.code).toBe(updatedCode);

      await new Promise((r) => setTimeout(r, 650));

      const sessionCheck = await request(ctx.baseUrl)
        .get(`/api/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(sessionCheck.status).toBe(200);
      expect(sessionCheck.body.session.currentCode).toBe(updatedCode);

      // Cursor tracking relay
      const cursorPromise = new Promise<{ position: { lineNumber: number; column: number } }>(
        (resolve) => {
          mentorSocket.once('cursor:sync', resolve);
        }
      );
      studentSocket.emit('cursor:change', {
        sessionId,
        position: { lineNumber: 2, column: 10 },
      });
      const cursorEvt = await cursorPromise;
      expect(cursorEvt.position.lineNumber).toBe(2);

      // Code snippet chat relay + DB persistence
      const chatPromise = new Promise<{ message: { content: string; type: string } }>((resolve) => {
        studentSocket.once('chat:new', resolve);
      });
      mentorSocket.emit('chat:send', {
        sessionId,
        content: 'const x = 42;',
        type: 'CODE_SNIPPET',
        language: 'typescript',
      });
      const chatEvt = await chatPromise;
      expect(chatEvt.message.type).toBe('CODE_SNIPPET');
      expect(chatEvt.message.content).toBe('const x = 42;');

      const messagesRes = await request(ctx.baseUrl)
        .get(`/api/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(messagesRes.status).toBe(200);
      expect(
        messagesRes.body.messages.some((m: { content: string }) => m.content === 'const x = 42;')
      ).toBe(true);

      // WebRTC SDP offer + answer relay
      const offerPromise = new Promise<{ sdp: { type: string } }>((resolve) => {
        studentSocket.once('webrtc:offer', resolve);
      });
      mentorSocket.emit('webrtc:offer', {
        sessionId,
        sdp: { type: 'offer', sdp: 'v=0\r\n' },
      });
      const offerEvt = await offerPromise;
      expect(offerEvt.sdp.type).toBe('offer');

      const answerPromise = new Promise<{ sdp: { type: string } }>((resolve) => {
        mentorSocket.once('webrtc:answer', resolve);
      });
      studentSocket.emit('webrtc:answer', {
        sessionId,
        sdp: { type: 'answer', sdp: 'v=0\r\n' },
      });
      const answerEvt = await answerPromise;
      expect(answerEvt.sdp.type).toBe('answer');
    } finally {
      mentorSocket.close();
      studentSocket.close();
    }
  });
});
