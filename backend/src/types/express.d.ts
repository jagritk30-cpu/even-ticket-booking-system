import type { AuthenticatedUser } from '../constants/roles';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}
