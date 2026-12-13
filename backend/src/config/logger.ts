import pino, { type Logger } from 'pino';

/**
 * Creates a structured logger that redacts credentials and stays silent in test runs.
 */
export function createLogger(nodeEnv: 'development' | 'test' | 'production'): Logger {
  return pino({
    level: nodeEnv === 'test' ? 'silent' : nodeEnv === 'production' ? 'info' : 'debug',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.body.password',
        'req.body.passwordHash',
        '*.password',
        '*.passwordHash',
      ],
      censor: '[REDACTED]',
    },
  });
}
