# ADR-010: Event Deletion Audit-Integrity Policy

## Context

Admins can delete events via `DELETE /api/events/:id`. However, bookings reference an `event` ID and store historical ticket counts, price snapshots, timestamps, and `confirmed`/`cancelled` status for `GET /api/bookings/me`.

## Decision

**Reject hard deletion (`409 EVENT_HAS_BOOKINGS`) whenever an event has any associated booking history (`confirmed` or `cancelled`).** Events with zero bookings are permanently deleted (`200`).

## Justification

- **Audit & History Integrity:** Hard-deleting an event with existing bookings would leave `Booking.event` dangling, breaking `GET /api/bookings/me` and erasing historical transaction evidence.
- **No Silent Data Loss:** Rather than cascading deletes or silently hiding records, returning `409 Conflict` communicates clearly to the admin why the event cannot be deleted once tickets have been booked.
- **Purposeful Indexing:** `Booking` maintains `{ event: 1, status: 1 }`, making the `exists()` check an $O(1)$ index lookup.
