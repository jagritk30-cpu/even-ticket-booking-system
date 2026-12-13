import { Router } from 'express';
import mongoose from 'mongoose';

const READY_STATE_LABELS: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;

  res.status(200).json({
    status: 'ok',
    service: 'event-ticket-booking-api',
    timestamp: new Date().toISOString(),
    database: READY_STATE_LABELS[readyState] ?? 'unknown',
  });
});
