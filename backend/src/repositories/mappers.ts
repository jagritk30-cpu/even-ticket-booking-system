import type { BookingStatus, EventCategory, EventDTO } from '../constants/events';

export interface BookingDTO {
  id: string;
  user: string;
  event: EventDTO;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface RawEventRecord {
  _id: unknown;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface RawBookingRecord {
  _id: unknown;
  user: unknown;
  event: unknown;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

export function toEventDTO(doc: RawEventRecord): EventDTO {
  return {
    id: String(doc._id),
    eventCode: doc.eventCode,
    name: doc.name,
    venue: doc.venue,
    category: doc.category,
    dateTime: doc.dateTime.toISOString(),
    ticketPrice: doc.ticketPrice,
    seatsAvailable: doc.seatsAvailable,
  };
}

export function toBookingDTO(booking: RawBookingRecord, event: RawEventRecord): BookingDTO {
  return {
    id: String(booking._id),
    user: String(booking.user),
    event: toEventDTO(event),
    tickets: booking.tickets,
    ticketPriceAtBooking: booking.ticketPriceAtBooking,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
  };
}
