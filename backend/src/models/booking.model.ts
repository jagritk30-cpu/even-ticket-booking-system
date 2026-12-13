import mongoose, { type Document, type Types, Schema } from 'mongoose';
import { BOOKING_STATUSES, type BookingStatus } from '../constants/events';

export interface BookingDocument extends Document {
  user: Types.ObjectId;
  event: Types.ObjectId;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<BookingDocument>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
    },
    ticketPriceAtBooking: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
      default: 'confirmed',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

bookingSchema.index({ user: 1, bookedAt: -1 });
bookingSchema.index({ event: 1, status: 1 });

export const BookingModel = mongoose.model<BookingDocument>('Booking', bookingSchema);
