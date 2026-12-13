# Test Report — Event Ticket Booking System

Generated: `2026-12-13` (post-review verification against real MongoDB `rs0` replica set).

## 1. Commands Executed

| Check                     | Command                                                                                                                    | Outcome                           |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| Format                    | `npm run format:check`                                                                                                     | Passed (0 issues)                 |
| Lint                      | `npm run lint`                                                                                                             | Passed (0 errors, 0 warnings)     |
| Typecheck                 | `npm run typecheck`                                                                                                        | Passed (`backend` + `frontend`)   |
| Build                     | `npm run build`                                                                                                            | Passed (`tsc` + `vite build`)     |
| Backend Tests & Coverage  | `MONGODB_TEST_URI="mongodb://127.0.0.1:27018/event_booking_test?replicaSet=rs0" npm run test:coverage --workspace=backend` | Passed (**8 files, 47/47 tests**) |
| Frontend Tests & Coverage | `npm run test:coverage --workspace=frontend`                                                                               | Passed (**4 files, 12/12 tests**) |

## 2. Test Counts Breakdown

### Backend (47 Tests across 8 Suites)

- `tests/foundation/health.test.ts` — 3 passed (health check, 404 route envelope, malformed JSON)
- `tests/foundation/validationAndErrors.test.ts` — 6 passed (Zod request validation, `AppError` mapping, Mongo `11000` duplicate code mapping, `500` masking, fail-fast env parsing)
- `tests/integration/auth.test.ts` — 9 passed (register, duplicate email, validation, role-escalation block, login, invalid credentials, missing/invalid/expired JWT, RBAC user vs admin)
- `tests/integration/events.test.ts` — 9 passed (admin create, RBAC enforcement, unique `eventCode` on create & update, deterministic upcoming sort, multi-filter search, invalid ranges & timezone-less/impossible dates, update, deletion audit-history policy, `add-seats` positive integer rule)
- `tests/integration/bookings.test.ts` — 12 passed (replica-set verification `setName === 'rs0'`, booking + price snapshot preservation, integer validation, availability conflict, past-event rejection, auth rejection, 16-way single-ticket concurrency, mixed multi-ticket concurrency invariant, owner-only `GET /me`, non-owner `403` cancel, single-use cancel + seat restoration, concurrent double-cancel protection, post-start cancel rejection)
- `tests/unit/seedAdmin.test.ts` — 3 passed (production guard, creation, idempotency & no-promotion guard)
- `tests/unit/eventService.test.ts` — 4 passed (past-date guards, `404` checks, past `endDate` search short-circuit)
- `tests/unit/bookingService.test.ts` — 1 passed (service-to-repository delegation)

### Frontend (12 Tests across 4 Suites)

- `tests/App.test.tsx` — 1 passed (landmarks & primary navigation)
- `tests/authAndRouting.test.tsx` — 5 passed (protected route redirect, login validation & `401` translation, register & standard-user nav hiding, `/admin` guard, admin nav + mobile menu + sign out)
- `tests/dashboardAndBooking.test.tsx` — 3 passed (error retry recovery + sold-out/started disabled buttons, client range validation + filter reset + debounced search, booking modal total preview + `409` translation + confirmation)
- `tests/bookingsAndAdmin.test.tsx` — 3 passed (conditional cancel visibility + cancel confirmation flow, admin add-seats + `409 EVENT_HAS_BOOKINGS` display, admin create/edit modal + `409 DUPLICATE_EVENT_CODE` display)

## 3. Coverage Summary (`v8`)

| Workspace                                | Statements | Branches   | Functions  | Lines      |
| :--------------------------------------- | :--------- | :--------- | :--------- | :--------- |
| **Backend (`@event-booking/backend`)**   | **90.86%** | **86.85%** | **96.59%** | **90.86%** |
| **Frontend (`@event-booking/frontend`)** | **95.40%** | **80.68%** | **79.72%** | **95.40%** |

## 4. Known Limitations

1. **Frontend API Mocking:** Frontend tests mock `fetch` in `jsdom` rather than running a full browser E2E suite (Playwright/Cypress) against a live Express + MongoDB server.
2. **Replica-Set Requirement for Transactions:** Backend booking and cancellation rely on MongoDB multi-document ACID transactions (`session.withTransaction`), which require MongoDB to run as a replica set (`rs0` locally via `docker-compose.yml` or MongoDB Atlas in production). Standalone `mongod` without `--replSet` cannot execute transactions.
3. **Node 25 `jsdom` Polyfills:** `frontend/tests/setup.ts` polyfills `localStorage` (when shadowed by Node 25's built-in flagless `localStorage`) and `HTMLDialogElement.prototype.showModal`/`close` because `jsdom` lacks full native `<dialog>` top-layer APIs.
4. **Docker Compose & Production Deployment:** Docker Desktop was not running during local verification, so `docker-compose.yml` container startup and live cloud deployment have not yet been executed in this session.
