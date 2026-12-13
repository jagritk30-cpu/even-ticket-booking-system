import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN is required'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('24h'),
});

export type AppEnv = z.infer<typeof envSchema>;

const TEST_DEFAULTS: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '4000',
  CORS_ORIGIN: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost:27017/event_booking_test?replicaSet=rs0',
  JWT_SECRET: 'test-only-jwt-secret-must-be-at-least-32-chars',
  JWT_EXPIRES_IN: '1h',
};

/**
 * Parses and validates runtime environment variables.
 * Non-secret defaults are injected only when NODE_ENV === 'test'.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv = process.env): AppEnv {
  const input =
    rawEnv.NODE_ENV === 'test'
      ? {
          ...TEST_DEFAULTS,
          ...rawEnv,
        }
      : rawEnv;

  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  return parsed.data;
}
