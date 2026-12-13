import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, fetchMyBookings } from '../api/bookingsApi';
import { translateApiError } from '../api/client';
import { ModalDialog } from '../components/ModalDialog';
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from '../components/StatusFeedback';
import { usePageTitle } from '../hooks/usePageTitle';
import type { BookingItem } from '../types/api';
import {
  canCancelBooking,
  formatCurrency,
  formatEventDateTime,
  isEventStarted,
} from '../utils/formatters';

export function MyBookingsPage() {
  usePageTitle('My Bookings');
  const queryClient = useQueryClient();
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: ({ signal }) => fetchMyBookings(signal),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    onSuccess: async (updated) => {
      setBookingToCancel(null);
      setCancelError(null);
      setSuccessMessage(
        `Booking for "${updated.event.name}" cancelled. ${updated.tickets} ${
          updated.tickets === 1 ? 'seat has' : 'seats have'
        } been returned to availability.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
    },
    onError: (err) => {
      setCancelError(translateApiError(err));
    },
  });

  const openCancelDialog = (booking: BookingItem) => {
    setCancelError(null);
    cancelMutation.reset();
    setBookingToCancel(booking);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your ticket reservations and cancel eligible bookings before an event starts.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-10 items-center self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Browse Events
        </Link>
      </div>

      {successMessage ? (
        <SuccessBanner message={successMessage} onDismiss={() => setSuccessMessage(null)} />
      ) : null}

      {bookingsQuery.isLoading ? (
        <LoadingState label="Loading your bookings..." />
      ) : bookingsQuery.isError ? (
        <ErrorBanner
          message={translateApiError(bookingsQuery.error)}
          onRetry={() => void bookingsQuery.refetch()}
        />
      ) : !bookingsQuery.data || bookingsQuery.data.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="You haven't booked any tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/"
              className="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Explore Upcoming Events
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {bookingsQuery.data.map((booking) => {
            const cancellable = canCancelBooking(booking);
            const eventStarted = isEventStarted(booking.event.dateTime);

            return (
              <li
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {booking.event.eventCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          booking.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-slate-900">{booking.event.name}</h2>
                    <p className="text-sm text-slate-600">
                      {booking.event.venue} &middot;{' '}
                      <time dateTime={booking.event.dateTime}>
                        {formatEventDateTime(booking.event.dateTime)}
                      </time>
                    </p>
                    <p className="text-xs text-slate-500">
                      Booked on{' '}
                      <time dateTime={booking.bookedAt}>
                        {formatEventDateTime(booking.bookedAt)}
                      </time>
                      {booking.cancelledAt ? (
                        <>
                          {' '}
                          &middot; Cancelled on{' '}
                          <time dateTime={booking.cancelledAt}>
                            {formatEventDateTime(booking.cancelledAt)}
                          </time>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-medium text-slate-700">
                        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} &times;{' '}
                        {formatCurrency(booking.ticketPriceAtBooking)}
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>

                    {cancellable ? (
                      <button
                        type="button"
                        onClick={() => openCancelDialog(booking)}
                        aria-label={`Cancel booking for ${booking.event.name}`}
                        className="inline-flex min-h-10 items-center rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                      >
                        Cancel booking
                      </button>
                    ) : booking.status === 'confirmed' && eventStarted ? (
                      <span className="text-xs font-medium text-slate-500">
                        Event started &mdash; cancellation closed
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ModalDialog
        isOpen={Boolean(bookingToCancel)}
        onClose={() => setBookingToCancel(null)}
        title="Cancel booking?"
      >
        {bookingToCancel ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Cancel your reservation of{' '}
              <span className="font-semibold">
                {bookingToCancel.tickets} {bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'}
              </span>{' '}
              for <span className="font-semibold">{bookingToCancel.event.name}</span>? These seats
              will immediately return to public availability.
            </p>

            {cancelError ? <ErrorBanner message={cancelError} /> : null}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setBookingToCancel(null)}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Keep booking
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(bookingToCancel.id)}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancellation'}
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
