import { Router } from 'express';
import type { AppEnv } from '../config/env';
import type { EventController } from '../controllers/event.controller';
import { authenticateJWT, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  addSeatsBodySchema,
  createEventBodySchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventBodySchema,
} from '../validators/event.validator';

export function createEventRouter(
  eventController: EventController,
  env: Pick<AppEnv, 'JWT_SECRET'>,
): Router {
  const router = Router();
  const requireAuth = authenticateJWT(env);
  const requireAdmin = requireRole('admin');

  router.use(requireAuth);

  router.get('/', asyncHandler(eventController.listUpcoming));
  router.get(
    '/search',
    validateRequest({ query: searchEventsQuerySchema }),
    asyncHandler(eventController.search),
  );

  router.post(
    '/',
    requireAdmin,
    validateRequest({ body: createEventBodySchema }),
    asyncHandler(eventController.create),
  );

  router.put(
    '/:id',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema, body: updateEventBodySchema }),
    asyncHandler(eventController.update),
  );

  router.delete(
    '/:id',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema }),
    asyncHandler(eventController.remove),
  );

  router.post(
    '/:id/add-seats',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema, body: addSeatsBodySchema }),
    asyncHandler(eventController.addSeats),
  );

  return router;
}
