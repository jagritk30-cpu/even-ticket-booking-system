import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { bookTickets } from '../api/bookingsApi';
import { translateApiError } from '../api/client';
import type { BookingItem, EventItem } from '../types/api';
import { calculateTotalPrice, formatCurrency, formatEventDateTime } from '../utils/formatters';
import { FormField } from './FormField';
import { ModalDialog } from './ModalDialog';
import { ErrorBanner } from './StatusFeedback';

interface BookTicketsDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (booking: BookingItem) => void;
}

export function BookTicketsDialog({ event, onClose, onSuccess }: BookTicketsDialogProps) {
  const queryClient = useQueryClient();
  const maxSeats = event?.seatsAvailable ?? 1;

  const schema = z.object({
    tickets: z.coerce
      .number({ invalid_type_error: 'Enter a whole number of tickets.' })
      .int('Ticket count must be a whole number.')
      .min(1, 'Select at least 1 ticket.')
      .max(maxSeats, `Only ${maxSeats} seat(s) available.`),
  });

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { tickets: 1 },
    mode: 'onBlur',
  });

  const mutation = useMutation({
    mutationFn: (tickets: number) => {
      if (!event) {
        throw new Error('No event selected.');
      }
      return bookTickets(event.id, tickets);
    },
    onSuccess: async (booking) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] }),
      ]);
      onSuccess(booking);
    },
  });

  useEffect(() => {
    if (event) {
      reset({ tickets: 1 });
      mutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, reset]);

  const rawTickets = watch('tickets');
  const numericTickets = Number(rawTickets);
  const validPreviewCount =
    Number.isInteger(numericTickets) && numericTickets >= 1 ? numericTickets : 0;
  const totalPreview = event ? calculateTotalPrice(event.ticketPrice, validPreviewCount) : 0;

  const onSubmit = (values: FormValues) => {
    mutation.mutate(values.tickets);
  };

  return (
    <ModalDialog
      isOpen={Boolean(event)}
      onClose={onClose}
      title={event ? `Book tickets: ${event.name}` : 'Book tickets'}
    >
      {event ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
            <p className="font-medium text-slate-900">{event.venue}</p>
            <p className="mt-0.5 text-xs text-slate-600">{formatEventDateTime(event.dateTime)}</p>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
              <span>Unit price: {formatCurrency(event.ticketPrice)}</span>
              <span className="font-semibold text-emerald-700">
                {event.seatsAvailable} seats available
              </span>
            </div>
          </div>

          {mutation.isError ? <ErrorBanner message={translateApiError(mutation.error)} /> : null}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField
              id="booking-tickets"
              label="Number of tickets"
              required
              hint={`Enter a whole number between 1 and ${event.seatsAvailable}.`}
              error={errors.tickets?.message}
            >
              {(a11y) => (
                <input
                  {...a11y}
                  type="number"
                  min={1}
                  max={event.seatsAvailable}
                  step={1}
                  autoFocus
                  required
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500"
                  {...register('tickets')}
                />
              )}
            </FormField>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">Estimated total</span>
              <span
                data-testid="booking-total-preview"
                className="text-lg font-bold text-indigo-900"
              >
                {formatCurrency(totalPreview)}
              </span>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {mutation.isPending ? 'Confirming...' : 'Confirm booking'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </ModalDialog>
  );
}
