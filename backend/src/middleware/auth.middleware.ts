import type { NextFunction, Request, Response } from 'express';
import type { AppEnv } from '../config/env';
import type { UserRole } from '../constants/roles';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import { MongooseUserRepository, type UserRepository } from '../repositories/user.repository';
import { verifyAuthToken } from '../utils/jwt';

function extractBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token;
}

/**
 * Verifies the Bearer JWT, loads the backing user record, and attaches req.user.
 */
export function authenticateJWT(
  env: Pick<AppEnv, 'JWT_SECRET'>,
  userRepository: UserRepository = new MongooseUserRepository(),
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        throw new UnauthorizedError('Missing or malformed Authorization header', 'UNAUTHORIZED');
      }

      const claims = verifyAuthToken(token, env.JWT_SECRET);
      const user = await userRepository.findById(claims.sub);
      if (!user) {
        throw new UnauthorizedError('Authenticated user no longer exists', 'UNAUTHORIZED');
      }

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Restricts route access to users holding one of the allowed roles.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Admin privileges are required for this action', 'FORBIDDEN'));
      return;
    }

    next();
  };
}
