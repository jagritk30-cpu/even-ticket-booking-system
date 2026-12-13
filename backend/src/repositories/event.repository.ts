import { type FilterQuery, Types } from 'mongoose';
import type { EventCategory, EventDTO } from '../constants/events';
import { BookingModel } from '../models/booking.model';
import { type EventDocument, EventModel } from '../models/event.model';
import { escapeRegex } from '../utils/regex';
import type { SearchEventsQuery } from '../validators/event.validator';

export interface CreateEventRecordInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdBy: string;
}

export interface UpdateEventRecordInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventRepository {
  create(input: CreateEventRecordInput): Promise<EventDTO>;
  findById(id: string): Promise<EventDTO | null>;
  findByEventCode(eventCode: string, excludeId?: string): Promise<EventDTO | null>;
  findUpcoming(now: Date): Promise<EventDTO[]>;
  searchUpcoming(filters: SearchEventsQuery, now: Date): Promise<EventDTO[]>;
  updateById(id: string, input: UpdateEventRecordInput): Promise<EventDTO | null>;
  deleteById(id: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<EventDTO | null>;
  hasBookings(eventId: string): Promise<boolean>;
}

function toEventDTO(doc: {
  _id: unknown;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}): EventDTO {
  return {
    id: String(doc._id),
    eventCode: doc.eventCode,
    name: doc.name,
    venue: doc.venue,
    category: doc.category,
    dateTime: doc.dateTime.toISOString(),
    ticketPrice: doc.ticketPrice,
    seatsAvailable: doc.seatsAvailable,
  };
}

export class MongooseEventRepository implements EventRepository {
  async create(input: CreateEventRecordInput): Promise<EventDTO> {
    const doc = await EventModel.create({
      ...input,
      createdBy: new Types.ObjectId(input.createdBy),
    });
    return toEventDTO(doc);
  }

  async findById(id: string): Promise<EventDTO | null> {
    const doc = await EventModel.findById(id).lean();
    return doc ? toEventDTO(doc) : null;
  }

  async findByEventCode(eventCode: string, excludeId?: string): Promise<EventDTO | null> {
    const filter: FilterQuery<EventDocument> = {
      eventCode: eventCode.trim().toUpperCase(),
      ...(excludeId ? { _id: { $ne: new Types.ObjectId(excludeId) } } : {}),
    };
    const doc = await EventModel.findOne(filter).lean();
    return doc ? toEventDTO(doc) : null;
  }

  async findUpcoming(now: Date): Promise<EventDTO[]> {
    const docs = await EventModel.find({ dateTime: { $gt: now } })
      .sort({ dateTime: 1, _id: 1 })
      .lean();
    return docs.map(toEventDTO);
  }

  async searchUpcoming(filters: SearchEventsQuery, now: Date): Promise<EventDTO[]> {
    const query: FilterQuery<EventDocument> = {};

    const minDate = filters.startDate && filters.startDate > now ? filters.startDate : now;
    const dateFilter: { $gt?: Date; $gte?: Date; $lte?: Date } = filters.startDate
      ? { $gte: minDate }
      : { $gt: now };

    if (filters.endDate) {
      dateFilter.$lte = filters.endDate;
    }
    query.dateTime = dateFilter;

    if (filters.name) {
      query.name = { $regex: escapeRegex(filters.name), $options: 'i' };
    }

    if (filters.venue) {
      query.venue = { $regex: escapeRegex(filters.venue), $options: 'i' };
    }

    if (filters.category) {
      query.category = filters.category;
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceFilter: { $gte?: number; $lte?: number } = {};
      if (filters.minPrice !== undefined) {
        priceFilter.$gte = filters.minPrice;
      }
      if (filters.maxPrice !== undefined) {
        priceFilter.$lte = filters.maxPrice;
      }
      query.ticketPrice = priceFilter;
    }

    const docs = await EventModel.find(query).sort({ dateTime: 1, _id: 1 }).lean();
    return docs.map(toEventDTO);
  }

  async updateById(id: string, input: UpdateEventRecordInput): Promise<EventDTO | null> {
    const doc = await EventModel.findByIdAndUpdate(
      id,
      { $set: input },
      { new: true, runValidators: true },
    ).lean();
    return doc ? toEventDTO(doc) : null;
  }

  async deleteById(id: string): Promise<boolean> {
    const deleted = await EventModel.findByIdAndDelete(id).lean();
    return deleted !== null;
  }

  async addSeats(id: string, seats: number): Promise<EventDTO | null> {
    const doc = await EventModel.findByIdAndUpdate(
      id,
      { $inc: { seatsAvailable: seats } },
      { new: true },
    ).lean();
    return doc ? toEventDTO(doc) : null;
  }

  async hasBookings(eventId: string): Promise<boolean> {
    const exists = await BookingModel.exists({ event: new Types.ObjectId(eventId) });
    return exists !== null;
  }
}
