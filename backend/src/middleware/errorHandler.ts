import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import type { Logger } from 'pino';
import { AppError, NotFoundError } from '../errors/AppError';

interface MongoDuplicateError {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

function isMalformedJsonError(err: unknown): err is SyntaxError & { status: number } {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status === 400
  );
}

function isDuplicateKeyError(err: unknown): err is MongoDuplicateError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as MongoDuplicateError).code === 11000
  );
}

/**
 * Fallback middleware for unmatched API routes.
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
}

/**
 * Centralized error formatter ensuring a consistent JSON error envelope
 * without leaking internal stack traces in responses.
 */
export function createErrorHandler(logger: Logger) {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    if (isMalformedJsonError(err)) {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body',
        },
      });
      return;
    }

    if (err instanceof mongoose.Error.CastError) {
      res.status(400).json({
        error: {
          code: 'INVALID_ID',
          message: `Invalid identifier for field "${err.path}"`,
        },
      });
      return;
    }

    if (err instanceof mongoose.Error.ValidationError) {
      const details = Object.values(err.errors).map((item) => ({
        field: item.path,
        message: item.message,
      }));
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Database schema validation failed',
          details,
        },
      });
      return;
    }

    if (isDuplicateKeyError(err)) {
      const duplicateField = err.keyPattern ? Object.keys(err.keyPattern)[0] : undefined;
      const code =
        duplicateField === 'email'
          ? 'DUPLICATE_EMAIL'
          : duplicateField === 'eventCode'
            ? 'DUPLICATE_EVENT_CODE'
            : 'DUPLICATE_RESOURCE';
      res.status(409).json({
        error: {
          code,
          message: duplicateField
            ? `A record with that ${duplicateField} already exists`
            : 'Duplicate resource conflict',
        },
      });
      return;
    }

    logger.error({ err }, 'Unhandled application error');

    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal error occurred',
      },
    });
  };
}
