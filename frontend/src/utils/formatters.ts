import type { BookingItem, EventCategory, EventItem } from '../types/api';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function calculateTotalPrice(unitPrice: number, quantity: number): number {
  return (Math.round(unitPrice * 100) * quantity) / 100;
}

export function formatEventDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return dateTimeFormatter.format(date);
}

export function formatCategoryLabel(category: EventCategory): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

export function isEventStarted(dateTimeIso: string, now: Date = new Date()): boolean {
  const eventDate = new Date(dateTimeIso);
  if (Number.isNaN(eventDate.getTime())) {
    return true;
  }
  return eventDate.getTime() <= now.getTime();
}

export function canBookEvent(event: EventItem, now: Date = new Date()): boolean {
  return event.seatsAvailable > 0 && !isEventStarted(event.dateTime, now);
}

export function canCancelBooking(booking: BookingItem, now: Date = new Date()): boolean {
  return booking.status === 'confirmed' && !isEventStarted(booking.event.dateTime, now);
}

/**
 * Converts a UTC ISO-8601 timestamp into the YYYY-MM-DDTHH:mm value expected by <input type="datetime-local">.
 */
export function toDateTimeLocalInput(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a local <input type="datetime-local"> string into a UTC ISO-8601 timestamp.
 */
export function localDateTimeToUtcIso(localValue: string): string {
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return localValue;
  }
  return date.toISOString();
}
