import type { NextFunction, Request, Response } from 'express';
import { type ZodTypeAny } from 'zod';
import { BadRequestError, type ErrorDetail } from '../errors/AppError';

export interface RequestSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * Validates request body, query, and params against Zod schemas and forwards
 * normalized validation details to the error middleware on failure.
 */
export function validateRequest(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ErrorDetail[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            field: issue.path.length > 0 ? `params.${issue.path.join('.')}` : 'params',
            message: issue.message,
          });
        }
      } else {
        req.params = result.data as Request['params'];
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            field: issue.path.length > 0 ? `query.${issue.path.join('.')}` : 'query',
            message: issue.message,
          });
        }
      } else {
        req.query = result.data as Request['query'];
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            field: issue.path.length > 0 ? issue.path.join('.') : 'body',
            message: issue.message,
          });
        }
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      next(new BadRequestError('Request validation failed', 'VALIDATION_ERROR', details));
      return;
    }

    next();
  };
}
