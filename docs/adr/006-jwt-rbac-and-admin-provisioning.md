# ADR-006: JWT Auth, RBAC & Safe Admin Provisioning

## Context

API endpoints must enforce token-based authentication and separate normal `user` privileges from `admin` privileges without exposing privilege-escalation paths.

## Decision

1. **Stateless JWT Bearer Auth:**
   - `POST /api/auth/login` and `POST /api/auth/register` return `{ token, user }`.
   - Tokens are signed with HS256 using `JWT_SECRET` (minimum 32 characters, validated at startup) with configurable `JWT_EXPIRES_IN` (default `24h`) and payload `{ sub: user.id, role: user.role }`.
   - Protected routes require `Authorization: Bearer <token>`. `authenticateJWT` verifies signature/expiry and attaches `req.user`.
2. **RBAC Enforcement:**
   - `requireRole('admin')` middleware checks `req.user.role` and returns `403 FORBIDDEN` for non-admin users.
   - Per PDF specification, all `/api/events*` and `/api/bookings*` endpoints require authentication; admin routes (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`) require `'admin'`.
3. **Preventing Public Role Escalation & Creating First Admin:**
   - `POST /api/auth/register` uses a strict Zod schema accepting only `{ name, email, password }` (unknown keys such as `role` are rejected with `400`) and always persists `role: 'user'`.
   - The first admin is provisioned out-of-band via an idempotent CLI seed script (`npm run seed:admin --workspace=backend`) reading `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from environment variables.

## Justification

Separating admin provisioning into an authenticated CLI/DB operation removes any HTTP attack surface for self-promoting to admin while remaining reproducible in local setup and deployment docs.
