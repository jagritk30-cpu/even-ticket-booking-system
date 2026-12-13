import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { translateApiError } from '../api/client';
import { hasActiveFilters, searchEvents } from '../api/eventsApi';
import { BookTicketsDialog } from '../components/BookTicketsDialog';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from '../components/StatusFeedback';
import { useDebounce } from '../hooks/useDebounce';
import { usePageTitle } from '../hooks/usePageTitle';
import type { BookingItem, EventItem, EventSearchFilters } from '../types/api';
import { validateEventFilters } from '../utils/filters';
import { formatCurrency } from '../utils/formatters';

const EMPTY_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function DashboardPage() {
  usePageTitle('Upcoming Events');
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);
  const debouncedFilters = useDebounce(filters, 300);
  const filterValidationError = validateEventFilters(filters);
  const debouncedValidationError = validateEventFilters(debouncedFilters);

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [bookingBanner, setBookingBanner] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', debouncedFilters],
    queryFn: ({ signal }) => searchEvents(debouncedFilters, signal),
    enabled: debouncedValidationError === null,
  });

  const handleBookingSuccess = (booking: BookingItem) => {
    setSelectedEvent(null);
    setBookingBanner(
      `Confirmed ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for "${booking.event.name}" (Total: ${formatCurrency(booking.totalPrice)}).`,
    );
  };

  const activeFilterCount = hasActiveFilters(debouncedFilters);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse upcoming shows, conferences, sports, and theatre events.
          </p>
        </div>
        <Link
          to="/bookings"
          className="inline-flex min-h-10 items-center self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          View My Bookings
        </Link>
      </div>

      {bookingBanner ? (
        <SuccessBanner message={bookingBanner} onDismiss={() => setBookingBanner(null)} />
      ) : null}

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(EMPTY_FILTERS)}
        validationError={filterValidationError}
      />

      {filterValidationError ? null : eventsQuery.isLoading ? (
        <LoadingState label="Loading upcoming events..." />
      ) : eventsQuery.isError ? (
        <ErrorBanner
          message={translateApiError(eventsQuery.error)}
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : !eventsQuery.data || eventsQuery.data.length === 0 ? (
        <EmptyState
          title={activeFilterCount ? 'No matching events found' : 'No upcoming events available'}
          description={
            activeFilterCount
              ? 'Try clearing or widening your search filters to see more upcoming events.'
              : 'Check back soon for newly scheduled events.'
          }
          action={
            activeFilterCount ? (
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <section aria-label="Upcoming events list">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {eventsQuery.data.length} {eventsQuery.data.length === 1 ? 'event' : 'events'}
            </span>
            {eventsQuery.isFetching ? <span>Refreshing...</span> : null}
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {eventsQuery.data.map((event) => (
              <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
            ))}
          </div>
        </section>
      )}

      <BookTicketsDialog
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={handleBookingSuccess}
      />
    </div>
  );
}
