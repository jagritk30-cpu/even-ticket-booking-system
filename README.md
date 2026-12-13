# Event Ticket Booking System

Full-stack MERN (**MongoDB, Express, React, Node.js + TypeScript**) Event Ticket Booking System built using Test-Driven Development (TDD) and SOLID design principles.

## Architecture

- **Monorepo (`npm` workspaces):** `backend/` (Express + TypeScript + Mongoose) and `frontend/` (React + TypeScript + Vite + Tailwind CSS).
- **Backend Layers:** Routes $\to$ Controllers $\to$ Services $\to$ Repositories/Models, with centralized Zod request validation and structured error middleware.
- **Database:** Persistent MongoDB 7 single-node replica set (`rs0`) via Docker Compose so multi-document ACID transactions and atomic conditional updates work identically locally, in CI, and in production.
- **Architecture Decision Records:** See [`docs/adr/README.md`](./docs/adr/README.md).
- **API Specification:** See [`docs/openapi.yaml`](./docs/openapi.yaml).
- **Deployment Guide:** See [`docs/deployment.md`](./docs/deployment.md).

## Prerequisites

- Node.js `>= 20` and npm `>= 10`
- Docker & Docker Compose (for the local MongoDB replica set)

## Local Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Update `JWT_SECRET` and `ADMIN_PASSWORD` in `backend/.env` before running outside local dev.

3. **Start persistent MongoDB replica set (`rs0`):**

   ```bash
   npm run db:up
   ```

4. **Seed a development-only admin account (optional/local dev):**

   ```bash
   npm run seed:admin
   ```

   Reads `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from `backend/.env`. Refuses to run when `NODE_ENV=production` and never promotes existing standard user accounts.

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

## Quality & Verification Commands

```bash
npm run lint           # ESLint across all workspaces
npm run format:check   # Prettier check across repository
npm run typecheck      # TypeScript typecheck (backend + frontend)
npm run test           # Vitest unit/integration suites (backend + frontend)
npm run test:coverage  # Vitest with v8 coverage reports
npm run build          # Production builds (backend tsc + frontend vite)
```

## Screenshots

_(Final UI screenshots will be added in `screenshots/` once frontend features are complete.)_

## Test Report

See [`reports/test-report.md`](./reports/test-report.md) for verified commands, test counts (**47 backend tests** against MongoDB `rs0` + **12 frontend tests**), v8 coverage (**90.86%** backend / **95.40%** frontend statements), and known limitations.

## My AI Usage

_(To be completed with full details of all AI tools used, workflow impact, and session reflections; raw session transcripts will be archived in `prompts/`.)_
