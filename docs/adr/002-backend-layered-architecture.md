# ADR-002: Express Layered Architecture & SOLID Boundaries

## Context

The backend API must remain modular, easy to test via TDD, and adhere to SOLID design principles.

## Decision

Organize `backend/src/` into four unidirectional layers:

1. **Routes (`routes/`)**: Express router declarations wiring middleware (`authenticate`, `requireRole`, `validate`) to controller methods.
2. **Controllers (`controllers/`)**: Thin HTTP adapters that read validated `req` data, invoke services, and send JSON responses with status codes. No business logic or Mongoose imports.
3. **Services (`services/`)**: Pure business rules (uniqueness checks, past-event guards, price snapshots, ownership verification) depending on repository interfaces (Dependency Inversion Principle).
4. **Repositories (`repositories/`) & Models (`models/`)**: Encapsulate Mongoose queries, MongoDB sessions/transactions, and atomic conditional updates.

Supporting cross-cutting modules: `validators/` (Zod schemas), `errors/` (`AppError` subclasses), `middleware/`, `config/`.

## Justification

- **SRP & DIP:** Services can be unit-tested against in-memory/mock repository contracts _and_ integration-tested end-to-end against real MongoDB without duplicating logic.
- **Maintainability:** Changing HTTP serialization or Mongoose query mechanics stays isolated to a single layer.
