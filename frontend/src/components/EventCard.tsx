import type { EventItem } from '../types/api';
import {
  canBookEvent,
  formatCategoryLabel,
  formatCurrency,
  formatEventDateTime,
  isEventStarted,
} from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const bookable = canBookEvent(event);

  const statusBadge = started
    ? { text: 'Started', style: 'bg-slate-200 text-slate-700' }
    : soldOut
      ? { text: 'Sold out', style: 'bg-rose-100 text-rose-800' }
      : {
          text: `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`,
          style: 'bg-emerald-100 text-emerald-800',
        };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {event.eventCode}
            </span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {formatCategoryLabel(event.category)}
            </span>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.style}`}>
            {statusBadge.text}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-semibold text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-medium text-slate-500">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-medium text-slate-500">Date &amp; time</dt>
            <dd className="text-right text-slate-800">
              <time dateTime={event.dateTime}>{formatEventDateTime(event.dateTime)}</time>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-medium text-slate-500">Ticket price</dt>
            <dd className="text-right text-base font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={!bookable}
          onClick={() => onBookClick(event)}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          {started ? 'Event started' : soldOut ? 'Sold out' : 'Book tickets'}
        </button>
      </div>
    </article>
  );
}
