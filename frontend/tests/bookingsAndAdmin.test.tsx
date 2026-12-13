import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookingItem, EventItem } from '../src/types/api';
import { mockJsonResponse, renderApp, seedTestSession, stubFetch } from './testUtils';

function futureIso(days = 5): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function pastIso(days = 1): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

describe('My Bookings & Admin Management Flows', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows cancel button only for confirmed upcoming bookings and updates after cancellation', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();

    const bookings: BookingItem[] = [
      {
        id: 'b-active',
        user: 'u1',
        event: {
          id: 'e1',
          eventCode: 'UP-1',
          name: 'Upcoming Concert',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
        tickets: 2,
        ticketPriceAtBooking: 50,
        totalPrice: 100,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        cancelledAt: null,
      },
      {
        id: 'b-cancelled',
        user: 'u1',
        event: {
          id: 'e2',
          eventCode: 'CANC-1',
          name: 'Cancelled Show',
          venue: 'Club',
          category: 'theatre',
          dateTime: futureIso(8),
          ticketPrice: 30,
          seatsAvailable: 20,
        },
        tickets: 1,
        ticketPriceAtBooking: 30,
        totalPrice: 30,
        bookedAt: new Date().toISOString(),
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
      },
      {
        id: 'b-past',
        user: 'u1',
        event: {
          id: 'e3',
          eventCode: 'PAST-1',
          name: 'Started Conference',
          venue: 'Expo',
          category: 'conference',
          dateTime: pastIso(1),
          ticketPrice: 80,
          seatsAvailable: 5,
        },
        tickets: 1,
        ticketPriceAtBooking: 80,
        totalPrice: 80,
        bookedAt: pastIso(2),
        status: 'confirmed',
        cancelledAt: null,
      },
    ];

    fetchMock
      .mockResolvedValueOnce(mockJsonResponse(200, { bookings }))
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          booking: { ...bookings[0], status: 'cancelled', cancelledAt: new Date().toISOString() },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          bookings: [
            { ...bookings[0], status: 'cancelled', cancelledAt: new Date().toISOString() },
            bookings[1],
            bookings[2],
          ],
        }),
      );

    seedTestSession({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' });
    renderApp('/bookings');

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText(/event started — cancellation closed/i)).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    await user.click(await screen.findByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /booking for "upcoming concert" cancelled/i,
    );
  });

  it('allows admin to add seats and displays 409 conflict clearly when deleting event with bookings', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    const event: EventItem = {
      id: 'e1',
      eventCode: 'ADM-1',
      name: 'Admin Managed Event',
      venue: 'Grand Arena',
      category: 'conference',
      dateTime: futureIso(10),
      ticketPrice: 99,
      seatsAvailable: 20,
    };

    fetchMock
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [event] }))
      .mockResolvedValueOnce(mockJsonResponse(200, { event: { ...event, seatsAvailable: 45 } }))
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [{ ...event, seatsAvailable: 45 }] }))
      .mockResolvedValueOnce(
        mockJsonResponse(409, {
          error: {
            code: 'EVENT_HAS_BOOKINGS',
            message: 'Cannot delete an event with existing booking history',
          },
        }),
      );

    seedTestSession({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' });
    renderApp('/admin');

    const addSeatsButtons = await screen.findAllByRole('button', { name: /add seats/i });
    await user.click(addSeatsButtons[0]);

    const seatsInput = await screen.findByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/added 25 seats/i);

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[0]);
    await user.click(await screen.findByRole('button', { name: /^delete event$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot be deleted because it has existing booking history/i,
    );
  });
});
