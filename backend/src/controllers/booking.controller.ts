import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { BookingService } from '../services/booking.service';
import type { BookTicketsBody } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const { tickets } = req.body as BookTicketsBody;
    const booking = await this.bookingService.bookTickets(req.user.id, req.params.id, tickets);
    res.status(201).json({ booking });
  };

  getMyBookings = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookings = await this.bookingService.getMyBookings(req.user.id);
    res.status(200).json({ bookings });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const booking = await this.bookingService.cancelBooking(req.params.id, req.user.id);
    res.status(200).json({ booking });
  };
}
