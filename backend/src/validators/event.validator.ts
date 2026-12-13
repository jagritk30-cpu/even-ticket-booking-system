import { z } from 'zod';
import { EVENT_CATEGORIES } from '../constants/events';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function isValidIsoDateOnly(dateOnly: string): Date | null {
  const candidate = new Date(`${dateOnly}T00:00:00.000Z`);
  if (Number.isNaN(candidate.getTime())) {
    return null;
  }
  // Reject calendar rollovers such as 2026-02-31
  return candidate.toISOString().startsWith(dateOnly) ? candidate : null;
}

function parseDateInput(raw: string, boundary: 'start' | 'end'): Date | null {
  const trimmed = raw.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const validDay = isValidIsoDateOnly(trimmed);
    if (!validDay) {
      return null;
    }
    const suffix = boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    return new Date(`${trimmed}${suffix}`);
  }

  if (!ISO_DATETIME_WITH_TZ_REGEX.test(trimmed)) {
    return null;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const isoDateTimeSchema = z
  .string()
  .trim()
  .refine((val) => ISO_DATETIME_WITH_TZ_REGEX.test(val) && !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid ISO-8601 UTC/offset date/time string (e.g. 2026-12-20T18:00:00Z)',
  })
  .transform((val) => new Date(val));

const categorySchema = z.string().trim().toLowerCase().pipe(z.enum(EVENT_CATEGORIES));

const priceSchema = z
  .number()
  .finite('Ticket price must be a finite number')
  .min(0, 'Ticket price cannot be negative')
  .refine((val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6, {
    message: 'Ticket price supports at most 2 decimal places',
  });

export const eventIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid event identifier'),
});

export const createEventBodySchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(2, 'Event code must be at least 2 characters')
      .max(40, 'Event code must be at most 40 characters')
      .transform((val) => val.toUpperCase()),
    name: z
      .string()
      .trim()
      .min(2, 'Event name must be at least 2 characters')
      .max(150, 'Event name must be at most 150 characters'),
    venue: z
      .string()
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(150, 'Venue must be at most 150 characters'),
    category: categorySchema,
    dateTime: isoDateTimeSchema,
    ticketPrice: priceSchema,
    seatsAvailable: z
      .number()
      .int('Seats available must be a whole number')
      .min(0, 'Seats available cannot be negative'),
  })
  .strict();

export const updateEventBodySchema = createEventBodySchema
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one event field must be provided for update',
  });

export const addSeatsBodySchema = z
  .object({
    seats: z.number().int('Seats must be a whole number').min(1, 'Seats to add must be at least 1'),
  })
  .strict();

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    venue: z.string().trim().min(1).max(150).optional(),
    category: categorySchema.optional(),
    startDate: z.string().trim().min(1).optional(),
    endDate: z.string().trim().min(1).optional(),
    minPrice: z.coerce
      .number()
      .finite('minPrice must be a valid number')
      .min(0, 'minPrice cannot be negative')
      .optional(),
    maxPrice: z.coerce
      .number()
      .finite('maxPrice must be a valid number')
      .min(0, 'maxPrice cannot be negative')
      .optional(),
  })
  .strict()
  .superRefine((query, ctx) => {
    let parsedStart: Date | null = null;
    let parsedEnd: Date | null = null;

    if (query.startDate !== undefined) {
      parsedStart = parseDateInput(query.startDate, 'start');
      if (!parsedStart) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: 'startDate must be a valid ISO date or timestamp',
        });
      }
    }

    if (query.endDate !== undefined) {
      parsedEnd = parseDateInput(query.endDate, 'end');
      if (!parsedEnd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: 'endDate must be a valid ISO date or timestamp',
        });
      }
    }

    if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be later than endDate',
      });
    }

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice',
      });
    }
  })
  .transform((query) => ({
    name: query.name,
    venue: query.venue,
    category: query.category,
    startDate: query.startDate ? parseDateInput(query.startDate, 'start')! : undefined,
    endDate: query.endDate ? parseDateInput(query.endDate, 'end')! : undefined,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
  }));

export type CreateEventBody = z.infer<typeof createEventBodySchema>;
export type UpdateEventBody = z.infer<typeof updateEventBodySchema>;
export type AddSeatsBody = z.infer<typeof addSeatsBodySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
