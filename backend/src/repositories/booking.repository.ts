import mongoose, { type ClientSession, Types } from 'mongoose';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import { BookingModel } from '../models/booking.model';
import { EventModel } from '../models/event.model';
import { type BookingDTO, type RawEventRecord, toBookingDTO } from './mappers';

export interface BookingRepository {
  bookTicketsAtomically(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<BookingDTO>;
  findByUser(userId: string): Promise<BookingDTO[]>;
  cancelBookingAtomically(bookingId: string, userId: string, now: Date): Promise<BookingDTO>;
}

function calculateTotalPrice(unitPrice: number, tickets: number): number {
  return (Math.round(unitPrice * 100) * tickets) / 100;
}

/**
 * Executes a callback inside a MongoDB replica-set ACID transaction,
 * automatically retiring transient write conflicts via session.withTransaction().
 */
async function runInTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    if (result === undefined) {
      throw new Error('Transaction completed without returning a result');
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export class MongooseBookingRepository implements BookingRepository {
  async bookTicketsAtomically(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<BookingDTO> {
    return runInTransaction(async (session) => {
      const updatedEvent = await EventModel.findOneAndUpdate(
        {
          _id: new Types.ObjectId(eventId),
          dateTime: { $gt: now },
          seatsAvailable: { $gte: tickets },
        },
        { $inc: { seatsAvailable: -tickets } },
        { new: true, session },
      ).lean();

      if (!updatedEvent) {
        const existing = await EventModel.findById(eventId).session(session).lean();
        if (!existing) {
          throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
        }
        if (existing.dateTime <= now) {
          throw new BadRequestError(
            'Past or already-started events cannot be booked',
            'EVENT_ALREADY_STARTED',
          );
        }
        throw new ConflictError(
          `Only ${existing.seatsAvailable} seat(s) available for this event`,
          'INSUFFICIENT_SEATS',
        );
      }

      const ticketPriceAtBooking = updatedEvent.ticketPrice;
      const totalPrice = calculateTotalPrice(ticketPriceAtBooking, tickets);

      const [created] = await BookingModel.create(
        [
          {
            user: new Types.ObjectId(userId),
            event: new Types.ObjectId(eventId),
            tickets,
            ticketPriceAtBooking,
            totalPrice,
            bookedAt: now,
            status: 'confirmed',
            cancelledAt: null,
          },
        ],
        { session },
      );

      return toBookingDTO(created, updatedEvent);
    });
  }

  async findByUser(userId: string): Promise<BookingDTO[]> {
    const docs = await BookingModel.find({ user: new Types.ObjectId(userId) })
      .sort({ bookedAt: -1, _id: -1 })
      .populate<{ event: RawEventRecord | null }>('event')
      .lean();

    return docs
      .filter((doc): doc is typeof doc & { event: RawEventRecord } => doc.event !== null)
      .map((doc) => toBookingDTO(doc, doc.event));
  }

  async cancelBookingAtomically(bookingId: string, userId: string, now: Date): Promise<BookingDTO> {
    return runInTransaction(async (session) => {
      const booking = await BookingModel.findById(bookingId).session(session).lean();
      if (!booking) {
        throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      }

      if (String(booking.user) !== userId) {
        throw new ForbiddenError(
          'Only the user who created this booking can cancel it',
          'FORBIDDEN',
        );
      }

      const event = await EventModel.findById(booking.event).session(session).lean();
      if (!event) {
        throw new NotFoundError('Associated event not found', 'EVENT_NOT_FOUND');
      }

      if (event.dateTime <= now) {
        throw new BadRequestError(
          'Bookings cannot be cancelled after the event has started',
          'EVENT_ALREADY_STARTED',
        );
      }

      const cancelledBooking = await BookingModel.findOneAndUpdate(
        {
          _id: new Types.ObjectId(bookingId),
          user: new Types.ObjectId(userId),
          status: 'confirmed',
        },
        {
          $set: {
            status: 'cancelled',
            cancelledAt: now,
          },
        },
        { new: true, session },
      ).lean();

      if (!cancelledBooking) {
        throw new ConflictError('Booking has already been cancelled', 'BOOKING_ALREADY_CANCELLED');
      }

      const restoredEvent = await EventModel.findByIdAndUpdate(
        booking.event,
        { $inc: { seatsAvailable: booking.tickets } },
        { new: true, session },
      ).lean();

      if (!restoredEvent) {
        throw new NotFoundError('Associated event not found', 'EVENT_NOT_FOUND');
      }

      return toBookingDTO(cancelledBooking, restoredEvent);
    });
  }
}
