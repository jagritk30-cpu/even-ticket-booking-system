export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface EventDTO {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}
