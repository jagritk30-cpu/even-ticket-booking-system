import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../src/types/api';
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

describe('Dashboard, Search Filters & Booking Flow', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('handles API errors with retry recovery and disables booking on sold-out or started events', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    const events: EventItem[] = [
      {
        id: 'e1',
        eventCode: 'OPEN-1',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureIso(4),
        ticketPrice: 40,
        seatsAvailable: 6,
      },
      {
        id: 'e2',
        eventCode: 'SOLD-1',
        name: 'Sold Out Show',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(5),
        ticketPrice: 55,
        seatsAvailable: 0,
      },
      {
        id: 'e3',
        eventCode: 'PAST-1',
        name: 'Already Started Show',
        venue: 'Hall',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 30,
        seatsAvailable: 12,
      },
    ];

    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse(500, {
          error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' },
        }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, { events }));

    seedTestSession({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(/database unavailable/i);
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^sold out$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^event started$/i })).toBeDisabled();
  });

  it('validates invalid price ranges locally and debounces search queries', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [] }))
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [] }));

    seedTestSession({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' });
    renderApp('/');

    expect(await screen.findByText(/no upcoming events available/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/min price/i), '100');
    await user.type(screen.getByLabelText(/max price/i), '50');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /minimum price cannot exceed maximum price/i,
    );

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    await user.type(screen.getByLabelText(/from date/i), '2027-05-10');
    await user.type(screen.getByLabelText(/to date/i), '2027-05-01');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /start date cannot be later than end date/i,
    );

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    await user.type(screen.getByLabelText(/event name/i), 'Jazz');

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes('/events/search?name=Jazz')),
      ).toBe(true);
    });
  });

  it('opens booking dialog with live total preview, translates server conflict, and confirms booking', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    const event: EventItem = {
      id: 'e1',
      eventCode: 'GALA-1',
      name: 'Symphony Gala',
      venue: 'Royal Hall',
      category: 'concert',
      dateTime: futureIso(6),
      ticketPrice: 25.5,
      seatsAvailable: 5,
    };

    fetchMock
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [event] }))
      .mockResolvedValueOnce(
        mockJsonResponse(409, {
          error: { code: 'INSUFFICIENT_SEATS', message: 'Only 1 seat available' },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, {
          booking: {
            id: 'b1',
            user: 'u1',
            event: { ...event, seatsAvailable: 3 },
            tickets: 2,
            ticketPriceAtBooking: 25.5,
            totalPrice: 51,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
            cancelledAt: null,
          },
        }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [{ ...event, seatsAvailable: 3 }] }));

    seedTestSession({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' });
    renderApp('/');

    await user.click(await screen.findByRole('button', { name: /book tickets/i }));

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');

    expect(screen.getByTestId('booking-total-preview')).toHaveTextContent('$51.00');

    // First submit triggers 409 conflict
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough seats remain/i);

    // Retry succeeds
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /confirmed 2 tickets for "symphony gala"/i,
    );
  });
});
