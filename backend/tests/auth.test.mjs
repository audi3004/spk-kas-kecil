import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createApp } = require('../src/app');
const { createAuthService } = require('../src/services/authService');
const { requireOwner } = require('../src/middlewares/auth');
const env = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  JWT_ISSUER: 'test',
  JWT_AUDIENCE: 'test-web',
  ACCESS_TTL_SECONDS: 600,
  REFRESH_TTL_DAYS: 7,
  COOKIE_SECURE: false,
  COOKIE_SAME_SITE: 'lax',
  TRUST_PROXY: 0,
  origins: ['http://127.0.0.1:5173'],
};
const origin = env.origins[0];
let app, users, sessions, repo;
beforeEach(async () => {
  const passwordHash = await bcrypt.hash('DemoPassword123!', 4);
  users = ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR'].map((roleCode, i) => ({
    id: String(i),
    name: roleCode,
    username: roleCode.toLowerCase(),
    roleCode,
    passwordHash,
    active: true,
  }));
  sessions = new Map();
  let queue = Promise.resolve();
  repo = {
    findByUsername: async (username) =>
      users.find((u) => u.username === username),
    findUser: async (id) => users.find((u) => u.id === id),
    findSession: async (id) => sessions.get(id),
    createSession: async (s) => sessions.set(s.id, s),
    revoke: async (id) => {
      sessions.get(id).revokedAt = new Date();
    },
    rotate: (id, fn) => {
      const run = queue.then(() =>
        fn(sessions.get(id), async (changes) =>
          Object.assign(sessions.get(id), changes),
        ),
      );
      queue = run.catch(() => {});
      return run;
    },
  };
  app = createApp({
    env,
    service: createAuthService(repo, env),
    ready: async () => {
      throw Error('offline');
    },
  });
});
const login = (role) =>
  request(app).post('/api/v1/auth/login').set('Origin', origin).send({
    username: role.toLowerCase(),
    password: 'DemoPassword123!',
  });
const cookie = (r) => r.headers['set-cookie'][0].split(';')[0];
describe('auth/API foundation', () => {
  it('health dan readiness membedakan proses dan database', async () => {
    expect((await request(app).get('/api/v1/health')).status).toBe(200);
    expect((await request(app).get('/api/v1/ready')).status).toBe(503);
  });
  it.each(['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR'])(
    'login/profil/role %s',
    async (role) => {
      const r = await login(role);
      expect(r.status).toBe(200);
      expect(r.body.data.refreshToken).toBeUndefined();
      expect(r.headers['set-cookie'][0]).toContain('HttpOnly');
      const token = r.body.data.accessToken;
      expect(
        (
          await request(app)
            .get('/api/v1/auth/me')
            .auth(token, { type: 'bearer' })
        ).body.data.role,
      ).toBe(role);
      for (const target of ['pemohon', 'keuangan', 'administrator'])
        expect(
          (
            await request(app)
              .get('/api/v1/access/' + target)
              .auth(token, { type: 'bearer' })
          ).status,
        ).toBe(target.toUpperCase() === role ? 200 : 403);
    },
  );
  it('menolak kredensial, body role, dan password >72 byte', async () => {
    expect(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send({ username: users[0].username, password: 'wrong' })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send({ username: users[0].username, password: 'a'.repeat(73) })
      ).status,
    ).toBe(422);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send({
            username: users[0].username,
            password: 'x',
            role: 'ADMINISTRATOR',
          })
      ).status,
    ).toBe(422);
  });
  it('menolak cookie endpoint tanpa origin terpercaya', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/logout')
          .set('Origin', 'https://evil.test')
      ).status,
    ).toBe(403);
  });
  it('rotasi refresh, reuse mencabut seluruh sesi termasuk akses baru', async () => {
    const first = await login('PEMOHON');
    const second = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', cookie(first));
    expect(second.status).toBe(200);
    expect(cookie(second)).not.toBe(cookie(first));
    expect([...sessions.values()][0].tokenHash).not.toContain('eyJ');
    expect(
      (
        await request(app)
          .post('/api/v1/auth/refresh')
          .set('Origin', origin)
          .set('Cookie', cookie(first))
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .auth(second.body.data.accessToken, { type: 'bearer' })
      ).status,
    ).toBe(401);
  });
  it('logout mencabut access dan refresh; logout idempotent', async () => {
    const r = await login('PEMOHON');
    expect(
      (
        await request(app)
          .post('/api/v1/auth/logout')
          .set('Origin', origin)
          .set('Cookie', cookie(r))
      ).status,
    ).toBe(204);
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .auth(r.body.data.accessToken, { type: 'bearer' })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/refresh')
          .set('Origin', origin)
          .set('Cookie', cookie(r))
      ).status,
    ).toBe(401);
    expect(
      (await request(app).post('/api/v1/auth/logout').set('Origin', origin))
        .status,
    ).toBe(204);
  });
  it('status akun dan role dibaca kembali dari repository', async () => {
    const r = await login('PEMOHON');
    users[0].roleCode = 'KEUANGAN';
    expect(
      (
        await request(app)
          .get('/api/v1/access/pemohon')
          .auth(r.body.data.accessToken, { type: 'bearer' })
      ).status,
    ).toBe(403);
    users[0].active = false;
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .auth(r.body.data.accessToken, { type: 'bearer' })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/refresh')
          .set('Origin', origin)
          .set('Cookie', cookie(r))
      ).status,
    ).toBe(401);
  });
  it('menolak token rusak, kedaluwarsa, issuer/audience salah, algoritma salah', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    for (const options of [
      { expiresIn: -1 },
      { issuer: 'other' },
      { audience: 'other' },
      { algorithm: 'HS384' },
    ]) {
      const token = jwt.sign(
        { sid: 'x', type: 'access' },
        env.JWT_ACCESS_SECRET,
        {
          algorithm: 'HS256',
          subject: '0',
          issuer: env.JWT_ISSUER,
          audience: env.JWT_AUDIENCE,
          expiresIn: 600,
          ...options,
        },
      );
      expect(
        (
          await request(app)
            .get('/api/v1/auth/me')
            .auth(token, { type: 'bearer' })
        ).status,
      ).toBe(401);
    }
  });
  it('sesi kedaluwarsa dan kepemilikan ditolak', async () => {
    const r = await login('PEMOHON');
    [...sessions.values()][0].expiresAt = new Date(0);
    expect(
      (
        await request(app)
          .get('/api/v1/auth/me')
          .auth(r.body.data.accessToken, { type: 'bearer' })
      ).status,
    ).toBe(401);
    expect(() => requireOwner({ id: 'a' }, { userId: 'b' })).toThrow();
    expect(() => requireOwner({ id: 'a' }, { userId: 'a' })).not.toThrow();
  });
});

it('error internal tidak membocorkan kode driver, SQL, atau stack', async () => {
  const broken = createApp({
    env,
    service: {
      login: async () => {
        const e = new Error('SQL SELECT password_hash FROM users');
        e.code = 'ER_SECRET';
        throw e;
      },
    },
  });
  const r = await request(broken)
    .post('/api/v1/auth/login')
    .set('Origin', origin)
    .send({ username: 'tester', password: 'valid' });
  expect(r.status).toBe(500);
  expect(r.body).toEqual({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan server.' },
  });
});
it('membatasi percobaan autentikasi dan menangani JSON tidak valid', async () => {
  for (let i = 0; i < 30; i++)
    await request(app).post('/api/v1/auth/refresh').set('Origin', origin);
  expect(
    (await request(app).post('/api/v1/auth/refresh').set('Origin', origin))
      .status,
  ).toBe(429);
  const r = await request(app)
    .post('/api/v1/auth/login')
    .set('Content-Type', 'application/json')
    .send('{broken');
  expect(r.status).toBe(400);
  expect(r.body.error.code).toBe('BAD_REQUEST');
});

it('login hanya menerima username, menormalkan kapital/spasi dan menolak email', async () => {
  const ok = await request(app)
    .post('/api/v1/auth/login')
    .set('Origin', origin)
    .send({ username: ' PEMOHON ', password: 'DemoPassword123!' });
  expect(ok.status).toBe(200);
  expect(ok.body.data.user.username).toBe('pemohon');
  for (const payload of [
    { email: 'pemohon@example.test', password: 'DemoPassword123!' },
    { username: 'pemohon@example.test', password: 'DemoPassword123!' },
    { username: 'ab', password: 'x' },
    { username: 'pemohon', password: '\u00e9'.repeat(37) },
  ])
    expect(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send(payload)
      ).status,
    ).toBe(422);
});

it('tidak menerbitkan token ketika akun berubah sebelum sesi dibuat', async () => {
  repo.createSession = async () => false;
  expect((await login('PEMOHON')).status).toBe(401);
  expect(sessions.size).toBe(0);
});
