export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: string;
  user: string;
  event: EventItem;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;
