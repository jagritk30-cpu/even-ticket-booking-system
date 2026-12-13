import type {
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload,
} from '../types/api';
import { apiRequest } from './client';

export async function fetchUpcomingEvents(signal?: AbortSignal): Promise<EventItem[]> {
  const data = await apiRequest<{ events: EventItem[] }>('/events', { signal });
  return data.events;
}

export function hasActiveFilters(filters: EventSearchFilters): boolean {
  return Boolean(
    filters.name?.trim() ||
    filters.venue?.trim() ||
    filters.category ||
    filters.startDate ||
    filters.endDate ||
    filters.minPrice?.trim() ||
    filters.maxPrice?.trim(),
  );
}

export async function searchEvents(
  filters: EventSearchFilters,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  if (!hasActiveFilters(filters)) {
    return fetchUpcomingEvents(signal);
  }

  const params = new URLSearchParams();
  if (filters.name?.trim()) params.set('name', filters.name.trim());
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  if (filters.minPrice?.trim()) params.set('minPrice', filters.minPrice.trim());
  if (filters.maxPrice?.trim()) params.set('maxPrice', filters.maxPrice.trim());

  const data = await apiRequest<{ events: EventItem[] }>(`/events/search?${params.toString()}`, {
    signal,
  });
  return data.events;
}

export async function createEvent(payload: CreateEventPayload): Promise<EventItem> {
  const data = await apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: payload,
  });
  return data.event;
}

export async function updateEvent(id: string, payload: UpdateEventPayload): Promise<EventItem> {
  const data = await apiRequest<{ event: EventItem }>(`/events/${id}`, {
    method: 'PUT',
    body: payload,
  });
  return data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await apiRequest<{ message: string; id: string }>(`/events/${id}`, {
    method: 'DELETE',
  });
}

export async function addEventSeats(id: string, seats: number): Promise<EventItem> {
  const data = await apiRequest<{ event: EventItem }>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: { seats },
  });
  return data.event;
}
