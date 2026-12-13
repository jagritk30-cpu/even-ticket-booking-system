import { Router } from 'express';
import type { AppEnv } from '../config/env';
import type { BookingController } from '../controllers/booking.controller';
import { authenticateJWT } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import { bookingIdParamSchema, bookTicketsBodySchema } from '../validators/booking.validator';
import { eventIdParamSchema } from '../validators/event.validator';

export function createEventBookingRouter(
  bookingController: BookingController,
  env: Pick<AppEnv, 'JWT_SECRET'>,
): Router {
  const router = Router();
  router.use(authenticateJWT(env));

  router.post(
    '/:id/book',
    validateRequest({ params: eventIdParamSchema, body: bookTicketsBodySchema }),
    asyncHandler(bookingController.book),
  );

  return router;
}

export function createBookingRouter(
  bookingController: BookingController,
  env: Pick<AppEnv, 'JWT_SECRET'>,
): Router {
  const router = Router();
  router.use(authenticateJWT(env));

  router.get('/me', asyncHandler(bookingController.getMyBookings));
  router.post(
    '/:id/cancel',
    validateRequest({ params: bookingIdParamSchema }),
    asyncHandler(bookingController.cancel),
  );

  return router;
}
