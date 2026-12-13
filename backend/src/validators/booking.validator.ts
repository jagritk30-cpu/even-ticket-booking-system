import { z } from 'zod';

export const bookingIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking identifier'),
});

export const bookTicketsBodySchema = z
  .object({
    tickets: z
      .number()
      .int('Ticket count must be a whole number')
      .min(1, 'Ticket count must be at least 1'),
  })
  .strict();

export type BookTicketsBody = z.infer<typeof bookTicketsBodySchema>;
