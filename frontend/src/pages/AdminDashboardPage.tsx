import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { translateApiError } from '../api/client';
import { fetchUpcomingEvents } from '../api/eventsApi';
import { AddSeatsDialog } from '../components/AddSeatsDialog';
import { AdminEventFormDialog } from '../components/AdminEventFormDialog';
import { DeleteEventDialog } from '../components/DeleteEventDialog';
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from '../components/StatusFeedback';
import { usePageTitle } from '../hooks/usePageTitle';
import type { EventItem } from '../types/api';
import { formatCategoryLabel, formatCurrency, formatEventDateTime } from '../utils/formatters';

export function AdminDashboardPage() {
  usePageTitle('Admin Console');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', 'admin'],
    queryFn: ({ signal }) => fetchUpcomingEvents(signal),
  });

  const openCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const openEdit = (event: EventItem) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Admin Event Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, or delete upcoming events and replenish seat inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          + Create event
        </button>
      </div>

      {banner ? <SuccessBanner message={banner} onDismiss={() => setBanner(null)} /> : null}

      {eventsQuery.isLoading ? (
        <LoadingState label="Loading events..." />
      ) : eventsQuery.isError ? (
        <ErrorBanner
          message={translateApiError(eventsQuery.error)}
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : !eventsQuery.data || eventsQuery.data.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="Create your first upcoming event so users can browse and book tickets."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Create first event
            </button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Upcoming events inventory management</caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Code
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Date &amp; time
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Seats
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {eventsQuery.data.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">
                        {event.venue} &middot; {formatCategoryLabel(event.category)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {formatEventDateTime(event.dateTime)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {event.seatsAvailable}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(event)}
                          aria-label={`Add seats to ${event.name}`}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                          Add seats
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(event)}
                          aria-label={`Edit ${event.name}`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEvent(event)}
                          aria-label={`Delete ${event.name}`}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {eventsQuery.data.map((event) => (
              <li
                key={event.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    {event.eventCode}
                  </span>
                  <span className="text-xs font-semibold text-slate-700">
                    {event.seatsAvailable} seats
                  </span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-slate-900">{event.name}</h2>
                <p className="text-xs text-slate-600">
                  {event.venue} &middot; {formatEventDateTime(event.dateTime)}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {formatCurrency(event.ticketPrice)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSeatsEvent(event)}
                    aria-label={`Add seats to ${event.name}`}
                    className="min-h-9 flex-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                  >
                    Add seats
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(event)}
                    aria-label={`Edit ${event.name}`}
                    className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingEvent(event)}
                    aria-label={`Delete ${event.name}`}
                    className="min-h-9 flex-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <AdminEventFormDialog
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => setFormOpen(false)}
        onSuccess={(msg) => {
          setFormOpen(false);
          setBanner(msg);
        }}
      />

      <AddSeatsDialog
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onSuccess={(msg) => {
          setSeatsEvent(null);
          setBanner(msg);
        }}
      />

      <DeleteEventDialog
        event={deletingEvent}
        onClose={() => setDeletingEvent(null)}
        onSuccess={(msg) => {
          setDeletingEvent(null);
          setBanner(msg);
        }}
      />
    </div>
  );
}
