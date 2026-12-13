# ADR-003: Mongoose Schemas & Indexing Strategy

## Context

The system manages users, events, and ticket bookings with uniqueness, search, and historical pricing integrity requirements.

## Decision

Define three Mongoose collections with explicit constraints, `toJSON` transforms (mapping `_id` -> `id`, stripping `__v` and sensitive fields), and targeted indexes:

1. **`User` (`users`)**
   - Fields: `name` (trimmed string), `email` (lowercase trimmed string), `passwordHash` (`select: false`), `role` (`'user' | 'admin'`, default `'user'`), timestamps.
   - Index: `{ email: 1 }` (`unique: true`).
2. **`Event` (`events`)**
   - Fields: `eventCode` (trimmed string), `name`, `venue`, `category` (lowercase enum: `'concert' | 'conference' | 'sports' | 'theatre' | 'other'`), `dateTime` (`Date`, UTC), `ticketPrice` (`Number`, `>= 0`, 2-decimal precision), `seatsAvailable` (`Number`, integer `>= 0`), `createdBy` (`ObjectId` ref `User`), timestamps.
   - Indexes:
     - `{ eventCode: 1 }` (`unique: true`) — enforces unique event code at DB level.
     - `{ dateTime: 1 }` — accelerates upcoming event listing and date-range filters.
     - `{ category: 1, dateTime: 1 }` and `{ ticketPrice: 1, dateTime: 1 }` — accelerates filtered search queries.
3. **`Booking` (`bookings`)**
   - Fields: `user` (`ObjectId` ref `User`), `event` (`ObjectId` ref `Event`), `tickets` (integer `>= 1`), `ticketPriceAtBooking` (`Number`, `>= 0` snapshot), `totalPrice` (`Number`, computed via integer cents `(Math.round(ticketPriceAtBooking * 100) * tickets) / 100`), `bookedAt` (`Date`), `status` (`'confirmed' | 'cancelled'`), `cancelledAt` (`Date | null`).
   - Indexes:
     - `{ user: 1, bookedAt: -1 }` — optimizes `GET /api/bookings/me`.
     - `{ event: 1, status: 1 }` — optimizes active-booking checks on `DELETE /api/events/:id`.

## Justification

Database-level unique indexes prevent race conditions on duplicate emails/event codes, while compound indexes match the exact query paths of `GET /api/events`, `GET /api/events/search`, `GET /api/bookings/me`, and `DELETE /api/events/:id`.
