import type { EventSearchFilters } from '../types/api';

export function validateEventFilters(filters: EventSearchFilters): string | null {
  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    return 'Start date cannot be later than end date.';
  }

  const minRaw = filters.minPrice?.trim();
  const maxRaw = filters.maxPrice?.trim();
  const minVal = minRaw ? Number(minRaw) : undefined;
  const maxVal = maxRaw ? Number(maxRaw) : undefined;

  if (minVal !== undefined && (Number.isNaN(minVal) || minVal < 0)) {
    return 'Minimum price must be 0 or greater.';
  }
  if (maxVal !== undefined && (Number.isNaN(maxVal) || maxVal < 0)) {
    return 'Maximum price must be 0 or greater.';
  }
  if (minVal !== undefined && maxVal !== undefined && minVal > maxVal) {
    return 'Minimum price cannot exceed maximum price.';
  }

  return null;
}
