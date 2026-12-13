import jwt, { type SignOptions } from 'jsonwebtoken';
import { USER_ROLES, type UserRole } from '../constants/roles';
import { UnauthorizedError } from '../errors/AppError';

export interface JwtClaims {
  sub: string;
  role: UserRole;
}

export function signAuthToken(claims: JwtClaims, secret: string, expiresIn: string): string {
  const options: SignOptions = {
    expiresIn: expiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(claims, secret, options);
}

export function verifyAuthToken(token: string, secret: string): JwtClaims {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, secret);
  } catch {
    throw new UnauthorizedError('Invalid or expired authentication token', 'INVALID_TOKEN');
  }

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    !('sub' in decoded) ||
    !('role' in decoded) ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.role !== 'string' ||
    !USER_ROLES.includes(decoded.role as UserRole)
  ) {
    throw new UnauthorizedError('Invalid authentication token payload', 'INVALID_TOKEN');
  }

  return {
    sub: decoded.sub,
    role: decoded.role as UserRole,
  };
}
