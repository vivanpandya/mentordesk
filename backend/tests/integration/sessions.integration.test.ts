import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { IntegrationTestContext, startIntegrationServer } from './testServer';

describe('Mentorship Sessions, Capacity Limits & Snapshots (Integration)', () => {
  let ctx: IntegrationTestContext;
  let mentorToken = '';
  let mentor2Token = '';
  let student1Token = '';
  let student2Token = '';
  let sessionId = '';
  let inviteCode = '';

  const runId = `sess-${Date.now()}`;
  const mentorEmail = `${runId}-m1@test.mentordesk.dev`;
  const mentor2Email = `${runId}-m2@test.mentordesk.dev`;
  const student1Email = `${runId}-s1@test.mentordesk.dev`;
  const student2Email = `${runId}-s2@test.mentordesk.dev`;

  beforeAll(async () => {
    ctx = await startIntegrationServer();

    const register = async (email: string, role: 'MENTOR' | 'STUDENT', fullName: string) => {
      const res = await request(ctx.baseUrl).post('/api/auth/register').send({
        email,
        password: 'Password123!',
        fullName,
        role,
      });
      return res.body.token as string;
    };

    mentorToken = await register(mentorEmail, 'MENTOR', 'Host Mentor');
    mentor2Token = await register(mentor2Email, 'MENTOR', 'Other Mentor');
    student1Token = await register(student1Email, 'STUDENT', 'First Student');
    student2Token = await register(student2Email, 'STUDENT', 'Second Student');
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.session.deleteMany({ where: { id: sessionId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [mentorEmail, mentor2Email, student1Email, student2Email] } },
    });
    await ctx.close();
  });

  it('enforces role boundaries on room creation and 1-on-1 student seat assignment', async () => {
    const studentCreate = await request(ctx.baseUrl)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ title: 'Forbidden Student Room', language: 'typescript' });
    expect(studentCreate.status).toBe(403);

    const created = await request(ctx.baseUrl)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        title: '1-on-1 Architecture Pairing',
        topic: 'Services & Controllers',
        language: 'typescript',
        durationMinutes: 45,
      });
    expect(created.status).toBe(201);
    sessionId = created.body.session.id;
    inviteCode = created.body.session.inviteCode;
    expect(inviteCode).toMatch(/^md-/);
    expect(created.body.session.status).toBe('SCHEDULED');

    // Open room preview hides room code until student formally joins
    const preview = await request(ctx.baseUrl)
      .get(`/api/sessions/${inviteCode}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(preview.status).toBe(200);
    expect(preview.body.canJoin).toBe(true);
    expect(preview.body.session.currentCode).toBe('');

    // Unrelated mentor cannot join as student
    const otherMentorJoin = await request(ctx.baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${mentor2Token}`)
      .send({ inviteCode });
    expect(otherMentorJoin.status).toBe(403);
    expect(otherMentorJoin.body.code).toBe('ROLE_MISMATCH');

    // First student joins and activates room
    const s1Join = await request(ctx.baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ inviteCode });
    expect(s1Join.status).toBe(200);
    expect(s1Join.body.joinedAs).toBe('STUDENT');
    expect(s1Join.body.session.status).toBe('ACTIVE');

    // Second student blocked once seat is taken
    const s2Join = await request(ctx.baseUrl)
      .post('/api/sessions/join')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ inviteCode });
    expect(s2Join.status).toBe(403);
    expect(s2Join.body.code).toBe('SESSION_FULL');
  });

  it('manages checkpoints, extensions, archive read-only guards, and clean deletion', async () => {
    const snapRes = await request(ctx.baseUrl)
      .post(`/api/sessions/${sessionId}/snapshots`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        label: 'Before refactor',
        language: 'typescript',
        code: 'console.log("checkpoint");',
      });
    expect(snapRes.status).toBe(201);
    const snapshotId = snapRes.body.snapshot.id;

    const listSnaps = await request(ctx.baseUrl)
      .get(`/api/sessions/${sessionId}/snapshots`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(listSnaps.status).toBe(200);
    expect(listSnaps.body.snapshots.length).toBeGreaterThanOrEqual(2);

    const restoreRes = await request(ctx.baseUrl)
      .post(`/api/sessions/${sessionId}/snapshots/${snapshotId}/restore`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.code).toBe('console.log("checkpoint");');

    const extendRes = await request(ctx.baseUrl)
      .post(`/api/sessions/${sessionId}/extend`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ minutes: 15 });
    expect(extendRes.status).toBe(200);
    expect(extendRes.body.session.durationMinutes).toBe(60);

    const listActive = await request(ctx.baseUrl)
      .get('/api/sessions?status=ACTIVE')
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(listActive.status).toBe(200);
    expect(listActive.body.sessions.some((s: { id: string }) => s.id === sessionId)).toBe(true);

    const endRes = await request(ctx.baseUrl)
      .post(`/api/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(endRes.status).toBe(200);
    expect(endRes.body.session.status).toBe('ENDED');

    // Restoring snapshots into an ended room is blocked
    const lockedRestore = await request(ctx.baseUrl)
      .post(`/api/sessions/${sessionId}/snapshots/${snapshotId}/restore`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(lockedRestore.status).toBe(400);
    expect(lockedRestore.body.code).toBe('SESSION_ENDED');

    const delRes = await request(ctx.baseUrl)
      .delete(`/api/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(delRes.status).toBe(200);
    sessionId = '';
  });
});
