import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { translateApiError } from '../api/client';
import { createEvent, updateEvent } from '../api/eventsApi';
import { EVENT_CATEGORIES, type EventItem } from '../types/api';
import {
  formatCategoryLabel,
  localDateTimeToUtcIso,
  toDateTimeLocalInput,
} from '../utils/formatters';
import { FormField } from './FormField';
import { ModalDialog } from './ModalDialog';
import { ErrorBanner } from './StatusFeedback';

const eventFormSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(2, 'Event code must be at least 2 characters.')
    .max(40, 'Event code must be at most 40 characters.'),
  name: z
    .string()
    .trim()
    .min(2, 'Event name must be at least 2 characters.')
    .max(150, 'Event name must be at most 150 characters.'),
  venue: z
    .string()
    .trim()
    .min(2, 'Venue must be at least 2 characters.')
    .max(150, 'Venue must be at most 150 characters.'),
  category: z.enum(EVENT_CATEGORIES),
  dateTimeLocal: z
    .string()
    .min(1, 'Date and time is required.')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid date and time.')
    .refine((val) => new Date(val).getTime() > Date.now(), 'Date and time must be in the future.'),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Enter a valid ticket price.' })
    .min(0, 'Ticket price cannot be negative.')
    .refine((val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6, {
      message: 'Use at most 2 decimal places.',
    }),
  seatsAvailable: z.coerce
    .number({ invalid_type_error: 'Enter a valid seat count.' })
    .int('Seats must be a whole number.')
    .min(0, 'Seats cannot be negative.'),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

interface AdminEventFormDialogProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function AdminEventFormDialog({
  isOpen,
  editingEvent,
  onClose,
  onSuccess,
}: AdminEventFormDialogProps) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editingEvent);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    mode: 'onBlur',
  });

  const mutation = useMutation({
    mutationFn: async (values: EventFormValues) => {
      const payload = {
        eventCode: values.eventCode.trim().toUpperCase(),
        name: values.name.trim(),
        venue: values.venue.trim(),
        category: values.category,
        dateTime: localDateTimeToUtcIso(values.dateTimeLocal),
        ticketPrice: values.ticketPrice,
        seatsAvailable: values.seatsAvailable,
      };
      if (editingEvent) {
        return updateEvent(editingEvent.id, payload);
      }
      return createEvent(payload);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      onSuccess(
        isEditing
          ? `Updated event "${saved.name}" (${saved.eventCode}).`
          : `Created event "${saved.name}" (${saved.eventCode}).`,
      );
    },
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    mutation.reset();
    if (editingEvent) {
      reset({
        eventCode: editingEvent.eventCode,
        name: editingEvent.name,
        venue: editingEvent.venue,
        category: editingEvent.category,
        dateTimeLocal: toDateTimeLocalInput(editingEvent.dateTime),
        ticketPrice: editingEvent.ticketPrice,
        seatsAvailable: editingEvent.seatsAvailable,
      });
    } else {
      reset({
        eventCode: '',
        name: '',
        venue: '',
        category: 'concert',
        dateTimeLocal: '',
        ticketPrice: 0,
        seatsAvailable: 50,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingEvent, reset]);

  const inputClass =
    'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500';

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit event: ${editingEvent?.name ?? ''}` : 'Create new event'}
    >
      <div className="space-y-4">
        {mutation.isError ? <ErrorBanner message={translateApiError(mutation.error)} /> : null}

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="admin-event-code"
              label="Event code"
              required
              error={errors.eventCode?.message}
            >
              {(a11y) => (
                <input
                  {...a11y}
                  type="text"
                  autoFocus
                  placeholder="EVT-2026"
                  spellCheck={false}
                  required
                  className={inputClass}
                  {...register('eventCode')}
                />
              )}
            </FormField>

            <FormField
              id="admin-event-category"
              label="Category"
              required
              error={errors.category?.message}
            >
              {(a11y) => (
                <select {...a11y} required className={inputClass} {...register('category')}>
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
          </div>

          <FormField id="admin-event-name" label="Event name" required error={errors.name?.message}>
            {(a11y) => (
              <input {...a11y} type="text" required className={inputClass} {...register('name')} />
            )}
          </FormField>

          <FormField id="admin-event-venue" label="Venue" required error={errors.venue?.message}>
            {(a11y) => (
              <input {...a11y} type="text" required className={inputClass} {...register('venue')} />
            )}
          </FormField>

          <FormField
            id="admin-event-datetime"
            label="Date & time (local)"
            required
            error={errors.dateTimeLocal?.message}
          >
            {(a11y) => (
              <input
                {...a11y}
                type="datetime-local"
                required
                className={inputClass}
                {...register('dateTimeLocal')}
              />
            )}
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="admin-event-price"
              label="Ticket price ($)"
              required
              error={errors.ticketPrice?.message}
            >
              {(a11y) => (
                <input
                  {...a11y}
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  className={inputClass}
                  {...register('ticketPrice')}
                />
              )}
            </FormField>

            <FormField
              id="admin-event-seats"
              label="Seats available"
              required
              error={errors.seatsAvailable?.message}
            >
              {(a11y) => (
                <input
                  {...a11y}
                  type="number"
                  min={0}
                  step={1}
                  required
                  className={inputClass}
                  {...register('seatsAvailable')}
                />
              )}
            </FormField>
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
              {mutation.isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Create event'}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
