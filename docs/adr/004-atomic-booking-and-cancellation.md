# ADR-004: Atomic Booking & Cancellation with Transactions

## Context

Simultaneous booking requests must never oversell seats, rejected bookings must never alter stock, and double-cancellation must never restore seats twice.

## Decision

Execute both booking and cancellation inside **MongoDB ACID transactions** (`session.withTransaction`) paired with **atomic conditional `findOneAndUpdate` predicates**:

### Booking (`POST /api/events/:id/book`)

1. Validate `tickets` is a whole number $\ge 1$.
2. Inside transaction (`session`):
   - Execute atomic conditional decrement:
     ```ts
     Event.findOneAndUpdate(
       { _id: eventId, dateTime: { $gt: now }, seatsAvailable: { $gte: tickets } },
       { $inc: { seatsAvailable: -tickets } },
       { new: true, session },
     );
     ```
   - If `null`, read `Event.findById(eventId).session(session)` to return the exact error (`404` missing, `400` already started/past, or `409` insufficient seats) while guaranteeing stock is untouched.
   - Insert `Booking` inside `session` using `updatedEvent.ticketPrice` for `ticketPriceAtBooking` and `totalPrice`.

### Cancellation (`POST /api/bookings/:id/cancel`)

1. Inside transaction (`session`):
   - Fetch booking + event: return `404` if missing, `403` if `booking.user !== currentUserId`.
   - Reject with `400` if `event.dateTime <= now`.
   - Atomically transition status only if still confirmed:
     ```ts
     Booking.findOneAndUpdate(
       { _id: bookingId, user: currentUserId, status: 'confirmed' },
       { $set: { status: 'cancelled', cancelledAt: now } },
       { new: true, session },
     );
     ```
   - If `null`, abort with `409` (already cancelled).
   - Atomically restore `seatsAvailable` via `$inc: { seatsAvailable: booking.tickets }` in `session`.

## Justification

- Conditional `$gte` + `$inc` eliminates read-modify-write oversell races.
- Conditional `status: 'confirmed'` transition eliminates double-cancel seat inflation.
- Wrapping both updates in a transaction guarantees no orphaned seat decrements or bookings without seat restoration on partial failure.
