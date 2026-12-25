import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { IntegrationTestContext, startIntegrationServer } from './testServer';

describe('Authentication, Profile & Password Recovery API (Integration)', () => {
  let ctx: IntegrationTestContext;
  let mentorToken = '';
  let studentToken = '';

  const runId = `auth-${Date.now()}`;
  const mentorEmail = `${runId}-mentor@test.mentordesk.dev`;
  const studentEmail = `${runId}-student@test.mentordesk.dev`;

  beforeAll(async () => {
    ctx = await startIntegrationServer();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [mentorEmail, studentEmail] } },
    });
    await ctx.close();
  });

  it('GET /api/health verifies PostgreSQL health and Helmet security headers', async () => {
    const res = await request(ctx.baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  it('registers users, prevents duplicate signups, logs in, and updates profile', async () => {
    const weak = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'OnlyLettersPassword',
      fullName: 'Weak Password User',
      role: 'MENTOR',
    });
    expect(weak.status).toBe(400);

    const mentorRes = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'Password123!',
      fullName: 'Integration Mentor',
      role: 'MENTOR',
      skills: ['TypeScript', 'PostgreSQL'],
    });
    expect(mentorRes.status).toBe(201);
    expect(mentorRes.body.token).toBeTruthy();
    expect(mentorRes.body.user.role).toBe('MENTOR');
    mentorToken = mentorRes.body.token;

    const duplicate = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: mentorEmail,
      password: 'Password123!',
      fullName: 'Duplicate Mentor',
      role: 'MENTOR',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('EMAIL_EXISTS');

    const studentRes = await request(ctx.baseUrl).post('/api/auth/register').send({
      email: studentEmail,
      password: 'Password123!',
      fullName: 'Integration Student',
      role: 'STUDENT',
    });
    expect(studentRes.status).toBe(201);
    studentToken = studentRes.body.token;

    const meRes = await request(ctx.baseUrl)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${mentorToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(mentorEmail);

    const updateRes = await request(ctx.baseUrl)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        fullName: 'Integration Mentor Updated',
        headline: 'Principal Architect',
        bio: 'Mentoring backend systems',
        skills: ['TypeScript', 'Node.js', 'WebRTC'],
        timezone: 'UTC',
        githubUrl: 'https://github.com/mentordesk-test',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.profile.fullName).toBe('Integration Mentor Updated');
    expect(updateRes.body.user.profile.skills).toContain('WebRTC');
  });

  it('supports stealth forgot-password, single-use reset token, and authenticated password changes', async () => {
    const unknown = await request(ctx.baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email: 'nonexistent@example.com' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.devResetUrl).toBeUndefined();

    const forgot = await request(ctx.baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email: studentEmail });
    expect(forgot.status).toBe(200);
    expect(forgot.body.devResetUrl).toContain('/reset-password?token=');

    const rawToken = new URL(forgot.body.devResetUrl).searchParams.get('token')!;
    expect(rawToken.length).toBeGreaterThanOrEqual(32);

    const weakReset = await request(ctx.baseUrl)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'OnlyLettersPassword' });
    expect(weakReset.status).toBe(400);

    const validReset = await request(ctx.baseUrl)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'NewStudentPass123!' });
    expect(validReset.status).toBe(200);

    const reuseReset = await request(ctx.baseUrl)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'AnotherPass123!' });
    expect(reuseReset.status).toBe(400);
    expect(reuseReset.body.code).toBe('INVALID_OR_EXPIRED_TOKEN');

    const oldLogin = await request(ctx.baseUrl)
      .post('/api/auth/login')
      .send({ email: studentEmail, password: 'Password123!' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(ctx.baseUrl)
      .post('/api/auth/login')
      .send({ email: studentEmail, password: 'NewStudentPass123!' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeTruthy();

    const wrongChange = await request(ctx.baseUrl)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ currentPassword: 'WrongPassword1!', newPassword: 'MentorUpdated123!' });
    expect(wrongChange.status).toBe(401);

    const okChange = await request(ctx.baseUrl)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({ currentPassword: 'Password123!', newPassword: 'MentorUpdated123!' });
    expect(okChange.status).toBe(200);

    const mentorNewLogin = await request(ctx.baseUrl)
      .post('/api/auth/login')
      .send({ email: mentorEmail, password: 'MentorUpdated123!' });
    expect(mentorNewLogin.status).toBe(200);

    const logoutRes = await request(ctx.baseUrl).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.ok).toBe(true);
    expect(studentToken).toBeTruthy();
  });
});
