import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { translateApiError } from '../api/client';
import { addEventSeats } from '../api/eventsApi';
import type { EventItem } from '../types/api';
import { FormField } from './FormField';
import { ModalDialog } from './ModalDialog';
import { ErrorBanner } from './StatusFeedback';

const addSeatsSchema = z.object({
  seats: z.coerce
    .number({ invalid_type_error: 'Enter a whole number of seats.' })
    .int('Seats must be a whole number.')
    .min(1, 'Add at least 1 seat.'),
});

type AddSeatsValues = z.infer<typeof addSeatsSchema>;

interface AddSeatsDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function AddSeatsDialog({ event, onClose, onSuccess }: AddSeatsDialogProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddSeatsValues>({
    resolver: zodResolver(addSeatsSchema),
    defaultValues: { seats: 25 },
    mode: 'onBlur',
  });

  const mutation = useMutation({
    mutationFn: (seats: number) => {
      if (!event) {
        throw new Error('No event selected.');
      }
      return addEventSeats(event.id, seats);
    },
    onSuccess: async (updated, addedSeats) => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      onSuccess(
        `Added ${addedSeats} seats to "${updated.name}". Available seats: ${updated.seatsAvailable}.`,
      );
    },
  });

  useEffect(() => {
    if (event) {
      reset({ seats: 25 });
      mutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, reset]);

  return (
    <ModalDialog
      isOpen={Boolean(event)}
      onClose={onClose}
      title={event ? `Add seats: ${event.name}` : 'Add seats'}
    >
      {event ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Current availability for <span className="font-semibold">{event.eventCode}</span>:{' '}
            <span className="font-semibold text-slate-900">{event.seatsAvailable} seats</span>.
          </p>

          {mutation.isError ? <ErrorBanner message={translateApiError(mutation.error)} /> : null}

          <form
            onSubmit={handleSubmit((values) => mutation.mutate(values.seats))}
            noValidate
            className="space-y-4"
          >
            <FormField
              id="admin-add-seats"
              label="Seats to add"
              required
              hint="Must be a positive whole number."
              error={errors.seats?.message}
            >
              {(a11y) => (
                <input
                  {...a11y}
                  type="number"
                  min={1}
                  step={1}
                  autoFocus
                  required
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500"
                  {...register('seats')}
                />
              )}
            </FormField>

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
                {mutation.isPending ? 'Adding...' : 'Add seats'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </ModalDialog>
  );
}
