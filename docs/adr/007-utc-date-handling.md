# ADR-007: UTC Date & Time Handling

## Context

Several business rules depend on comparing event start time against the current time ("upcoming events", "past events cannot be booked", "cancel only before event starts", and UI disabled state when "already started").

## Decision

- Store all timestamps (`Event.dateTime`, `Booking.bookedAt`, `Booking.cancelledAt`) as MongoDB `Date` values representing **UTC**.
- Validate API date/time inputs (`dateTime`, `startDate`, `endDate`) as ISO-8601 strings with explicit timezone/offset (normalized to UTC `Date` instances).
- Perform all server-side cutoff comparisons against `new Date()` in UTC.
- In the React frontend, convert local `<input type="datetime-local">` values to UTC ISO-8601 strings before API submission and format returned UTC ISO-8601 timestamps into the user's local timezone for display.

## Justification

Eliminates off-by-timezone bugs when developer machines, CI runners, database servers, and browsers operate in different timezones.
