import { describe, expect, it, vi } from 'vitest';
import type { BookingRepository } from '../../src/repositories/booking.repository';
import { BookingService } from '../../src/services/booking.service';

describe('BookingService delegation', () => {
  it('forwards book, list, and cancel calls with timestamps to BookingRepository', async () => {
    const repo: BookingRepository = {
      bookTicketsAtomically: vi.fn().mockResolvedValue({ id: 'b1' }),
      findByUser: vi.fn().mockResolvedValue([]),
      cancelBookingAtomically: vi.fn().mockResolvedValue({ id: 'b1', status: 'cancelled' }),
    };

    const service = new BookingService(repo);
    const now = new Date('2026-12-13T12:00:00.000Z');

    await service.bookTickets('u1', 'e1', 2, now);
    expect(repo.bookTicketsAtomically).toHaveBeenCalledWith('u1', 'e1', 2, now);

    await service.getMyBookings('u1');
    expect(repo.findByUser).toHaveBeenCalledWith('u1');

    await service.cancelBooking('b1', 'u1', now);
    expect(repo.cancelBookingAtomically).toHaveBeenCalledWith('b1', 'u1', now);
  });
});
