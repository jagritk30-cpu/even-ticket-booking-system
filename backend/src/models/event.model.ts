import mongoose, { type Document, type Types, Schema } from 'mongoose';
import { EVENT_CATEGORIES, type EventCategory } from '../constants/events';

export interface EventDocument extends Document {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<EventDocument>(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: true,
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        const { _id, __v: _version, ...rest } = ret;
        return {
          id: String(_id),
          ...rest,
        };
      },
    },
  },
);

// Deterministic upcoming-event listing & date-range searches
eventSchema.index({ dateTime: 1, _id: 1 });
// Category + upcoming date filter
eventSchema.index({ category: 1, dateTime: 1 });
// Price-range + upcoming date filter
eventSchema.index({ ticketPrice: 1, dateTime: 1 });

export const EventModel = mongoose.model<EventDocument>('Event', eventSchema);
