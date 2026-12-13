import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { translateApiError } from '../api/client';
import { deleteEvent } from '../api/eventsApi';
import type { EventItem } from '../types/api';
import { ModalDialog } from './ModalDialog';
import { ErrorBanner } from './StatusFeedback';

interface DeleteEventDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function DeleteEventDialog({ event, onClose, onSuccess }: DeleteEventDialogProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      onSuccess(`Deleted event "${event?.name ?? ''}".`);
    },
  });

  useEffect(() => {
    if (event) {
      mutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id]);

  return (
    <ModalDialog
      isOpen={Boolean(event)}
      onClose={onClose}
      title={event ? `Delete event: ${event.name}?` : 'Delete event'}
    >
      {event ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to permanently delete{' '}
            <span className="font-semibold">{event.name}</span> ({event.eventCode})? Events with
            existing booking history cannot be deleted.
          </p>

          {mutation.isError ? <ErrorBanner message={translateApiError(mutation.error)} /> : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Keep event
            </button>
            <button
              type="button"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(event.id)}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              {mutation.isPending ? 'Deleting...' : 'Delete event'}
            </button>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
