import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { AppEnv } from '../config/env';
import type { AuthController } from '../controllers/auth.controller';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import { loginBodySchema, registerBodySchema } from '../validators/auth.validator';

export function createAuthRouter(
  authController: AuthController,
  env: Pick<AppEnv, 'NODE_ENV'>,
): Router {
  const router = Router();

  if (env.NODE_ENV !== 'test') {
    router.use(
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 25,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: {
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many authentication attempts, please try again later.',
          },
        },
      }),
    );
  }

  router.post(
    '/register',
    validateRequest({ body: registerBodySchema }),
    asyncHandler(authController.register),
  );
  router.post(
    '/login',
    validateRequest({ body: loginBodySchema }),
    asyncHandler(authController.login),
  );

  return router;
}
