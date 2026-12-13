import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { EventService } from '../services/event.service';
import type {
  AddSeatsBody,
  CreateEventBody,
  SearchEventsQuery,
  UpdateEventBody,
} from '../validators/event.validator';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const event = await this.eventService.createEvent(req.body as CreateEventBody, req.user.id);
    res.status(201).json({ event });
  };

  listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.listUpcomingEvents();
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.searchEvents(req.query as unknown as SearchEventsQuery);
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.updateEvent(req.params.id, req.body as UpdateEventBody);
    res.status(200).json({ event });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(req.params.id);
    res.status(200).json({ message: 'Event deleted successfully', id: req.params.id });
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = req.body as AddSeatsBody;
    const event = await this.eventService.addSeats(req.params.id, seats);
    res.status(200).json({ event });
  };
}
