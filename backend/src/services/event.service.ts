import type { EventDTO } from '../constants/events';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import type { EventRepository } from '../repositories/event.repository';
import type {
  CreateEventBody,
  SearchEventsQuery,
  UpdateEventBody,
} from '../validators/event.validator';

export class EventService {
  constructor(private readonly eventRepository: EventRepository) {}

  async createEvent(
    input: CreateEventBody,
    createdBy: string,
    now = new Date(),
  ): Promise<EventDTO> {
    if (input.dateTime <= now) {
      throw new BadRequestError('Event date and time must be in the future', 'PAST_EVENT_DATE');
    }

    await this.ensureUniqueEventCode(input.eventCode);

    return this.eventRepository.create({
      ...input,
      createdBy,
    });
  }

  async listUpcomingEvents(now = new Date()): Promise<EventDTO[]> {
    return this.eventRepository.findUpcoming(now);
  }

  async searchEvents(filters: SearchEventsQuery, now = new Date()): Promise<EventDTO[]> {
    if (filters.endDate && filters.endDate <= now) {
      return [];
    }
    return this.eventRepository.searchUpcoming(filters, now);
  }

  async updateEvent(eventId: string, input: UpdateEventBody, now = new Date()): Promise<EventDTO> {
    const existing = await this.eventRepository.findById(eventId);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    if (input.dateTime && input.dateTime <= now) {
      throw new BadRequestError('Event date and time must be in the future', 'PAST_EVENT_DATE');
    }

    if (input.eventCode) {
      await this.ensureUniqueEventCode(input.eventCode, eventId);
    }

    const updated = await this.eventRepository.updateById(eventId, input);
    if (!updated) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return updated;
  }

  private async ensureUniqueEventCode(eventCode: string, excludeId?: string): Promise<void> {
    const duplicate = await this.eventRepository.findByEventCode(eventCode, excludeId);
    if (duplicate) {
      throw new ConflictError(
        `An event with code "${eventCode}" already exists`,
        'DUPLICATE_EVENT_CODE',
      );
    }
  }

  async deleteEvent(eventId: string): Promise<void> {
    const existing = await this.eventRepository.findById(eventId);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const hasBookings = await this.eventRepository.hasBookings(eventId);
    if (hasBookings) {
      throw new ConflictError(
        'Cannot delete an event with existing booking history; audit records must be preserved',
        'EVENT_HAS_BOOKINGS',
      );
    }

    await this.eventRepository.deleteById(eventId);
  }

  async addSeats(eventId: string, seats: number): Promise<EventDTO> {
    const updated = await this.eventRepository.addSeats(eventId, seats);
    if (!updated) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return updated;
  }
}
