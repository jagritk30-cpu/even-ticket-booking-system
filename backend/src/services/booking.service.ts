import type { BookingDTO } from '../repositories/mappers';
import type { BookingRepository } from '../repositories/booking.repository';

export class BookingService {
  constructor(private readonly bookingRepository: BookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    now = new Date(),
  ): Promise<BookingDTO> {
    return this.bookingRepository.bookTicketsAtomically(userId, eventId, tickets, now);
  }

  async getMyBookings(userId: string): Promise<BookingDTO[]> {
    return this.bookingRepository.findByUser(userId);
  }

  async cancelBooking(bookingId: string, userId: string, now = new Date()): Promise<BookingDTO> {
    return this.bookingRepository.cancelBookingAtomically(bookingId, userId, now);
  }
}
