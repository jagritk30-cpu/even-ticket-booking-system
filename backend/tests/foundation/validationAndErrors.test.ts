import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseEnv } from '../../src/config/env';
import { createLogger } from '../../src/config/logger';
import { ConflictError } from '../../src/errors/AppError';
import { createErrorHandler } from '../../src/middleware/errorHandler';
import { validateRequest } from '../../src/middleware/validateRequest';

describe('Validation & Error Middleware Foundation', () => {
  const logger = createLogger('test');

  function buildTestApp() {
    const app = express();
    app.use(express.json());

    app.post(
      '/test-validate/:id',
      validateRequest({
        params: z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId') }),
        body: z.object({ count: z.number().int().min(1) }).strict(),
      }),
      (req, res) => {
        res.status(200).json({ id: req.params.id, count: req.body.count });
      },
    );

    app.get('/test-conflict', (_req, _res, next) => {
      next(new ConflictError('Event code already exists', 'DUPLICATE_EVENT_CODE'));
    });

    app.get('/test-unexpected', () => {
      throw new Error('Sensitive internal DB failure');
    });

    app.get('/test-dup-code', (_req, _res, next) => {
      next({ code: 11000, keyPattern: { eventCode: 1 } });
    });

    app.use(createErrorHandler(logger));
    return app;
  }

  it('passes valid validated params and body through to handler', async () => {
    const app = buildTestApp();
    const validId = '507f1f77bcf86cd799439011';

    const res = await request(app).post(`/test-validate/${validId}`).send({ count: 3 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: validId, count: 3 });
  });

  it('returns 400 VALIDATION_ERROR with field details for invalid input', async () => {
    const app = buildTestApp();

    const res = await request(app).post('/test-validate/bad-id').send({ count: 0 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'params.id' }),
        expect.objectContaining({ field: 'count' }),
      ]),
    );
  });

  it('serializes AppError subclasses with their status and code', async () => {
    const app = buildTestApp();

    const res = await request(app).get('/test-conflict');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'DUPLICATE_EVENT_CODE',
        message: 'Event code already exists',
      },
    });
  });

  it('masks unexpected errors as 500 INTERNAL_ERROR without leaking details', async () => {
    const app = buildTestApp();

    const res = await request(app).get('/test-unexpected');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal error occurred',
      },
    });
  });

  it('maps MongoDB duplicate-key 11000 errors on eventCode to 409 DUPLICATE_EVENT_CODE', async () => {
    const app = buildTestApp();

    const res = await request(app).get('/test-dup-code');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('parseEnv fails fast when required non-test variables are missing', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(/Invalid environment configuration/);
  });
});
