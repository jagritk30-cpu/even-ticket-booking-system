# ADR-008: API Validation, Error Shape, Security & Logging

## Context

The API needs predictable error handling, strong input validation, production security middleware, structured observability, and fail-fast configuration.

## Decision

1. **Input Validation:** Use **Zod** schemas per endpoint (`body`, `params`, `query`) via a generic `validateRequest` middleware. Validate MongoDB ObjectId route params (`24-char hex`) before hitting repositories.
2. **Error Response Envelope & Status Codes:**
   All errors flow into a centralized `errorHandler` middleware returning:
   ```json
   {
     "error": {
       "code": "ERROR_CODE",
       "message": "Human-readable explanation",
       "details": []
     }
   }
   ```
   Status mapping: `400` (validation, malformed ID, past event action), `401` (missing/invalid/expired JWT, bad credentials), `403` (insufficient role or non-owner cancellation), `404` (resource not found), `409` (duplicate email/eventCode, insufficient seats, already cancelled, delete event with confirmed bookings), `429` (rate limit), `500` (unexpected error, no stack trace leaked in production).
3. **Security Middleware:**
   - `helmet()` for security headers.
   - `cors({ origin: env.CORS_ORIGIN, credentials: false })` restricting origins explicitly.
   - `express-rate-limit` on `/api/auth/*` (strict brute-force protection) and `/api/*` (general ceiling), disabled or raised in `NODE_ENV=test` so parallel concurrency tests are not throttled.
4. **Structured Logging:** `pino` + `pino-http` logging JSON in production, pretty-printed in development, and silent in test mode, redacting `req.headers.authorization` and `req.body.password`.
5. **Environment Validation:** Parse `process.env` at startup via Zod (`env.ts`), failing fast if required variables (`MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN`) are missing or invalid.

## Justification

Centralizing validation, error mapping, security headers, and env checks keeps controllers focused strictly on HTTP coordination while preventing common Express misconfigurations.
