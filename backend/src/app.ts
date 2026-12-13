import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import type { AppEnv } from './config/env';
import { createLogger } from './config/logger';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler';
import { MongooseBookingRepository } from './repositories/booking.repository';
import { MongooseEventRepository } from './repositories/event.repository';
import { MongooseUserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter, createEventBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { healthRouter } from './routes/health.routes';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';

/**
 * Builds the Express application instance without binding a network port,
 * allowing deterministic Supertest execution in automated tests.
 */
export function createApp(env: AppEnv): Express {
  const app = express();
  const logger = createLogger(env.NODE_ENV);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: false,
    }),
  );

  if (env.NODE_ENV !== 'test') {
    app.use(
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 300,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: {
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests, please try again later.',
          },
        },
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  const userRepository = new MongooseUserRepository();
  const authService = new AuthService(userRepository, env);
  const authController = new AuthController(authService);

  const eventRepository = new MongooseEventRepository();
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);

  const bookingRepository = new MongooseBookingRepository();
  const bookingService = new BookingService(bookingRepository);
  const bookingController = new BookingController(bookingService);

  app.use('/api', healthRouter);
  app.use('/api/auth', createAuthRouter(authController, env));
  app.use('/api/events', createEventRouter(eventController, env));
  app.use('/api/events', createEventBookingRouter(bookingController, env));
  app.use('/api/bookings', createBookingRouter(bookingController, env));

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
