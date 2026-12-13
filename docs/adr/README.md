# Architecture Decision Records (ADRs)

All decisions below govern the **Event Ticket Booking System** built from the official TDD Kata specification.

| ADR                                                          | Title                                                 | Status   |
| :----------------------------------------------------------- | :---------------------------------------------------- | :------- |
| [001](./001-workspace-structure.md)                          | npm Workspaces Monorepo Structure                     | Accepted |
| [002](./002-backend-layered-architecture.md)                 | Express Layered Architecture & SOLID Boundaries       | Accepted |
| [003](./003-mongoose-schemas-and-indexes.md)                 | Mongoose Schemas & Indexing Strategy                  | Accepted |
| [004](./004-atomic-booking-and-cancellation.md)              | Atomic Booking & Cancellation with Transactions       | Accepted |
| [005](./005-local-mongodb-replica-set.md)                    | Local & CI MongoDB Replica-Set Setup                  | Accepted |
| [006](./006-jwt-rbac-and-admin-provisioning.md)              | JWT Auth, RBAC & Safe Admin Provisioning              | Accepted |
| [007](./007-utc-date-handling.md)                            | UTC Date & Time Handling                              | Accepted |
| [008](./008-validation-errors-security-and-observability.md) | API Validation, Error Shape, Security & Logging       | Accepted |
| [009](./009-frontend-architecture-and-a11y.md)               | React Architecture, State, Validation & Accessibility | Accepted |
| [010](./010-event-deletion-policy.md)                        | Event Deletion Audit-Integrity Policy                 | Accepted |
