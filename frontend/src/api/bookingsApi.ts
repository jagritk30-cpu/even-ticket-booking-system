import type { BookingItem } from '../types/api';
import { apiRequest } from './client';

export async function bookTickets(eventId: string, tickets: number): Promise<BookingItem> {
  const data = await apiRequest<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
  });
  return data.booking;
}

export async function fetchMyBookings(signal?: AbortSignal): Promise<BookingItem[]> {
  const data = await apiRequest<{ bookings: BookingItem[] }>('/bookings/me', { signal });
  return data.bookings;
}

export async function cancelBooking(bookingId: string): Promise<BookingItem> {
  const data = await apiRequest<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
  return data.booking;
}
