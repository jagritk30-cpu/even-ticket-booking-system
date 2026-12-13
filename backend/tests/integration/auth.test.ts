import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { parseEnv } from '../../src/config/env';
import { createLogger } from '../../src/config/logger';
import { authenticateJWT, requireRole } from '../../src/middleware/auth.middleware';
import { createErrorHandler } from '../../src/middleware/errorHandler';
import { UserModel } from '../../src/models/user.model';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

describe('Authentication & Authorization Integration (TDD)', () => {
  const env = parseEnv({ NODE_ENV: 'test' });
  const app = createApp(env);

  beforeAll(async () => {
    await connectTestDb('auth');
    await UserModel.syncIndexes();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new standard user, hashes password, and omits sensitive fields', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Walker',
        email: 'Alice@Example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Walker',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();

      const saved = await UserModel.findOne({ email: 'alice@example.com' }).select('+passwordHash');
      expect(saved).not.toBeNull();
      expect(saved?.role).toBe('user');
      expect(saved?.passwordHash).not.toBe('StrongPassword123!');
      expect(await bcrypt.compare('StrongPassword123!', saved!.passwordHash)).toBe(true);
    });

    it('rejects duplicate email registration (case-insensitive) with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice Walker',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Alice Clone',
        email: 'ALICE@example.com',
        password: 'AnotherPassword123!',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('DUPLICATE_EMAIL');
    });

    it('rejects invalid email, short password, or blank name with 400 validation details', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: ' ',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
    });

    it('prevents public registration from assigning the admin role', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mallory Attacker',
        email: 'mallory@example.com',
        password: 'StrongPassword123!',
        role: 'admin',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');

      const adminUser = await UserModel.findOne({ email: 'mallory@example.com' });
      expect(adminUser).toBeNull();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Builder',
        email: 'bob@example.com',
        password: 'StrongPassword123!',
      });
    });

    it('logs in valid user and returns JWT + sanitized user profile', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Bob Builder',
        email: 'bob@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password or unknown email with 401 INVALID_CREDENTIALS', async () => {
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword123!',
      });
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'StrongPassword123!',
      });
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('JWT & Role Authorization Middleware', () => {
    function buildProtectedTestApp() {
      const testApp = express();
      testApp.use(express.json());
      testApp.get('/protected', authenticateJWT(env), (req, res) => {
        res.status(200).json({ user: req.user });
      });
      testApp.get('/admin-only', authenticateJWT(env), requireRole('admin'), (req, res) => {
        res.status(200).json({ adminId: req.user?.id });
      });
      testApp.use(createErrorHandler(createLogger('test')));
      return testApp;
    }

    it('rejects missing, malformed, or expired JWTs with 401', async () => {
      const protectedApp = buildProtectedTestApp();

      const missing = await request(protectedApp).get('/protected');
      expect(missing.status).toBe(401);

      const badScheme = await request(protectedApp)
        .get('/protected')
        .set('Authorization', 'Token abc');
      expect(badScheme.status).toBe(401);

      const invalidToken = await request(protectedApp)
        .get('/protected')
        .set('Authorization', 'Bearer not.a.valid.jwt');
      expect(invalidToken.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439011', role: 'user' },
        env.JWT_SECRET,
        {
          expiresIn: -10,
        },
      );
      const expiredRes = await request(protectedApp)
        .get('/protected')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('allows valid JWT on protected route and rejects standard user on admin route with 403', async () => {
      const protectedApp = buildProtectedTestApp();

      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Standard User',
        email: 'user@example.com',
        password: 'StrongPassword123!',
      });

      const userToken = registerRes.body.token as string;

      const userOk = await request(protectedApp)
        .get('/protected')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userOk.status).toBe(200);
      expect(userOk.body.user).toMatchObject({
        email: 'user@example.com',
        role: 'user',
      });

      const forbiddenRes = await request(protectedApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');
    });

    it('allows seeded admin user on admin-only route', async () => {
      const protectedApp = buildProtectedTestApp();

      const passwordHash = await bcrypt.hash('AdminSecret123!', 10);
      await UserModel.create({
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash,
        role: 'admin',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminSecret123!',
      });
      expect(loginRes.status).toBe(200);

      const adminRes = await request(protectedApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${loginRes.body.token as string}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.adminId).toBe(loginRes.body.user.id);
    });
  });
});
