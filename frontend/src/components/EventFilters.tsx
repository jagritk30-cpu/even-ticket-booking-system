import { EVENT_CATEGORIES, type EventCategory, type EventSearchFilters } from '../types/api';
import { formatCategoryLabel } from '../utils/formatters';

interface EventFiltersProps {
  filters: EventSearchFilters;
  onChange: (next: EventSearchFilters) => void;
  onClear: () => void;
  validationError: string | null;
}

export function EventFilters({ filters, onChange, onClear, validationError }: EventFiltersProps) {
  const updateField = <K extends keyof EventSearchFilters>(
    key: K,
    value: EventSearchFilters[K],
  ) => {
    onChange({ ...filters, [key]: value });
  };

  const hasAny = Boolean(
    filters.name ||
    filters.venue ||
    filters.category ||
    filters.startDate ||
    filters.endDate ||
    filters.minPrice ||
    filters.maxPrice,
  );

  const inputClass =
    'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-2xs transition focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600';

  return (
    <search aria-label="Search and filter upcoming events" className="block">
      <form
        onSubmit={(e) => e.preventDefault()}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">Search &amp; Filter Events</h2>
          {hasAny ? (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex min-h-8 items-center rounded-md px-2.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="filter-name" className="text-xs font-medium text-slate-700">
              Event name
            </label>
            <input
              id="filter-name"
              type="search"
              value={filters.name ?? ''}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Jazz, Summit"
              spellCheck={false}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-venue" className="text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="filter-venue"
              type="search"
              value={filters.venue ?? ''}
              onChange={(e) => updateField('venue', e.target.value)}
              placeholder="e.g. Madison Arena"
              spellCheck={false}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="filter-category" className="text-xs font-medium text-slate-700">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category ?? ''}
              onChange={(e) => updateField('category', e.target.value as EventCategory | '')}
              className={inputClass}
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {formatCategoryLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="filter-min-price" className="text-xs font-medium text-slate-700">
                Min price ($)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice ?? ''}
                onChange={(e) => updateField('minPrice', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="filter-max-price" className="text-xs font-medium text-slate-700">
                Max price ($)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice ?? ''}
                onChange={(e) => updateField('maxPrice', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1 sm:col-span-1 lg:col-span-2">
            <label htmlFor="filter-start-date" className="text-xs font-medium text-slate-700">
              From date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate ?? ''}
              onChange={(e) => updateField('startDate', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1 sm:col-span-1 lg:col-span-2">
            <label htmlFor="filter-end-date" className="text-xs font-medium text-slate-700">
              To date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate ?? ''}
              onChange={(e) => updateField('endDate', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {validationError ? (
          <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">
            {validationError}
          </p>
        ) : null}
      </form>
    </search>
  );
}
