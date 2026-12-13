# Event Ticket Booking System (`EventPass`)

Full-stack MERN (**MongoDB, Express, React, Node.js + TypeScript**) Event Ticket Booking System built using strict Test-Driven Development (TDD) and SOLID design principles.

## Project Overview

EventPass enables users to register, authenticate via Bearer JWTs, browse and filter upcoming events, atomically book tickets without overselling, and cancel eligible bookings before an event begins. Admin users can create, update, and delete events (subject to booking-history audit preservation) and replenish seat inventory.

## Architecture

- **Monorepo (`npm` workspaces):** `backend/` (Express + TypeScript + Mongoose) and `frontend/` (React 19 + TypeScript + Vite + Tailwind CSS v4).
- **Backend Layers:** Routes $\to$ Controllers $\to$ Services $\to$ Repositories/Models, with centralized Zod request validation and unified JSON error handling (`{ error: { code, message, details? } }`).
- **Concurrency & Persistence:** Persistent MongoDB 7 replica set (`rs0`) using multi-document ACID transactions (`session.withTransaction`) paired with atomic conditional `findOneAndUpdate` stock/status guards.
- **Architecture Decision Records:** [`docs/adr/README.md`](./docs/adr/README.md) (ADR-001 through ADR-010).
- **API Specification (OpenAPI 3.1.0):** [`docs/openapi.yaml`](./docs/openapi.yaml).

### Implemented API Endpoints

- **Health:** `GET /api/health`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`
- **Events (Protected):** `GET /api/events`, `GET /api/events/search`, `POST /api/events` _(Admin)_, `PUT /api/events/:id` _(Admin)_, `DELETE /api/events/:id` _(Admin)_, `POST /api/events/:id/add-seats` _(Admin)_
- **Bookings (Protected):** `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` _(Owner only)_

## Key Assumptions & Decisions

1. **Protected Event Reads:** Per the specification, `GET /api/events` and `GET /api/events/search` require JWT authentication; unauthenticated visitors are routed to Sign in / Create account.
2. **Safe Admin Provisioning:** Public registration strictly assigns `role: "user"` (rejecting `role` fields). Local development admins are created out-of-band via `npm run seed:admin` (which refuses `NODE_ENV=production`).
3. **UTC Timestamps:** All event dates and booking timestamps are validated, stored, and compared in UTC ISO-8601 (`dateTime > now`).
4. **Event Deletion Policy ([ADR-010](./docs/adr/010-event-deletion-policy.md)):** Events without bookings can be hard-deleted (`200`), whereas events with any `confirmed` or `cancelled` booking history return `409 EVENT_HAS_BOOKINGS` to preserve auditability.
5. **Categories & Pricing:** Supported categories are `concert`, `conference`, `sports`, `theatre`, and `other`; prices are non-negative numbers with up to 2 decimal places, snapshotted onto each booking record.

## Prerequisites

- Node.js `>= 20` and npm `>= 10`
- Docker & Docker Compose (for the local MongoDB `rs0` replica set)

## Local Setup

1. **Install dependencies:**

   ```bash
   npm ci
   ```

2. **Configure environment variables:**

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Update `JWT_SECRET` and `ADMIN_PASSWORD` in `backend/.env` before running locally.

3. **Start persistent MongoDB replica set (`rs0`):**

   ```bash
   npm run db:up
   ```

4. **Seed a development-only admin account (optional):**

   ```bash
   npm run seed:admin
   ```

5. **Run development servers:**

   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

## Environment Variables

### Backend (`backend/.env`)

| Variable           | Description                                               | Default / Example                                             |
| :----------------- | :-------------------------------------------------------- | :------------------------------------------------------------ |
| `NODE_ENV`         | Runtime environment (`development`, `test`, `production`) | `development`                                                 |
| `PORT`             | Express server port                                       | `4000`                                                        |
| `CORS_ORIGIN`      | Allowed frontend origin                                   | `http://localhost:5173`                                       |
| `MONGODB_URI`      | MongoDB replica-set connection string                     | `mongodb://localhost:27017/event_booking?replicaSet=rs0`      |
| `MONGODB_TEST_URI` | Isolated test database connection string                  | `mongodb://localhost:27017/event_booking_test?replicaSet=rs0` |
| `JWT_SECRET`       | HS256 signing secret (min 32 characters)                  | _(set locally)_                                               |
| `JWT_EXPIRES_IN`   | JWT expiration duration                                   | `24h`                                                         |
| `ADMIN_NAME`       | Initial admin display name (for `seed:admin`)             | `System Admin`                                                |
| `ADMIN_EMAIL`      | Initial admin email (for `seed:admin`)                    | `admin@example.com`                                           |
| `ADMIN_PASSWORD`   | Initial admin password (for `seed:admin`)                 | _(set locally)_                                               |

### Frontend (`frontend/.env`)

| Variable            | Description          | Default / Example           |
| :------------------ | :------------------- | :-------------------------- |
| `VITE_API_BASE_URL` | Backend API base URL | `http://localhost:4000/api` |

## Available Scripts

| Command                                   | Purpose                                             |
| :---------------------------------------- | :-------------------------------------------------- |
| `npm run dev:backend`                     | Run Express API in watch mode (`tsx`)               |
| `npm run dev:frontend`                    | Run Vite React dev server                           |
| `npm run lint`                            | Run ESLint across all workspaces                    |
| `npm run format` / `npm run format:check` | Format or verify formatting with Prettier           |
| `npm run typecheck`                       | Run TypeScript type checks across workspaces        |
| `npm run test` / `npm run test:coverage`  | Run Vitest suites (and v8 coverage)                 |
| `npm run build`                           | Compile backend (`tsc`) and frontend (`vite build`) |
| `npm run seed:admin`                      | Create initial development admin account            |
| `npm run db:up` / `npm run db:down`       | Start or stop local MongoDB `rs0` Docker container  |

## Test Report

See [`reports/test-report.md`](./reports/test-report.md) for executed commands, test counts (**47 backend tests** against MongoDB `rs0` + **12 frontend tests**), v8 coverage (**90.86%** backend / **95.40%** frontend statements), and known limitations.

## Screenshots

### User Journey

![Sign in page](./screenshots/01-login.png)
![Upcoming events dashboard with search and sold-out state](./screenshots/02-events-dashboard.png)
![Accessible booking modal with total price preview](./screenshots/03-booking-dialog.png)
![My Bookings page with confirmed and cancelled statuses](./screenshots/04-my-bookings.png)

### Admin Journey

![Admin Event Management table](./screenshots/05-admin-console.png)
![Admin Create Event modal](./screenshots/06-admin-create-event.png)

## Deployment Status

- **Live Deployment:** Not yet deployed to a public URL (no cloud credentials/remote configured in this repository).
- **Ready Configuration & Guide:** Declarative configs are included in [`render.yaml`](./render.yaml) (API), [`frontend/vercel.json`](./frontend/vercel.json), [`frontend/public/_redirects`](./frontend/public/_redirects), and [`docs/deployment.md`](./docs/deployment.md) (MongoDB Atlas + Render/Railway + Vercel/Netlify).
- **CI Workflow:** Configured in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) and validated locally via `js-yaml`; remote GitHub Actions execution will trigger once pushed to a GitHub repository.

## My AI Usage

### Tools Used

- **Antigravity (Gemini):** Used throughout the assessment as a pair-programming assistant.

### How I Used AI

- **Planning & Architecture:** Identified specification ambiguities against the official PDF and documented Architecture Decision Records (`docs/adr/001`–`010`), OpenAPI contracts (`docs/openapi.yaml`), and a Red-Green-Refactor milestone plan.
- **TDD & Backend Implementation:** Drafted failing integration and unit tests first for authentication/RBAC, events CRUD/search/deletion policy, and transactional booking/cancellation concurrency races, then implemented layered Express/Mongoose code to satisfy those tests.
- **Frontend & Accessibility:** Built separated API client/type modules, React Hook Form + Zod validation, accessible native `<dialog>` modals, and React Testing Library tests guided by Modern Web Guidance.
- **Code Review, CI & Docs:** Conducted a full codebase review (tightening ISO timezone validation and Mongo duplicate-key error mapping), configured GitHub Actions CI and deployment blueprints, captured live UI screenshots, and archived raw session logs in `prompts/`.

### Reflection on Workflow Impact

Using AI in strict TDD increments accelerated boilerplate creation (Zod schemas, Mongoose wiring, TypeScript interfaces, and test scaffolding) while keeping domain invariants verifiable against real tests—such as catching Vitest parallel database collisions, validating real MongoDB replica-set transactions, and fixing a floating-point decimal precision check during refactoring. Every generated module was reviewed, linted, typechecked, and verified directly against automated test suites.
