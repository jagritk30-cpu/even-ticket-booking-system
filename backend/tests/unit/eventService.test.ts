import { describe, expect, it, vi } from 'vitest';
import type { EventRepository } from '../../src/repositories/event.repository';
import { EventService } from '../../src/services/event.service';

function createMockEventRepo(): EventRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    findByEventCode: vi.fn().mockResolvedValue(null),
    findUpcoming: vi.fn().mockResolvedValue([]),
    searchUpcoming: vi.fn().mockResolvedValue([]),
    updateById: vi.fn().mockResolvedValue(null),
    deleteById: vi.fn().mockResolvedValue(false),
    addSeats: vi.fn().mockResolvedValue(null),
    hasBookings: vi.fn().mockResolvedValue(false),
  };
}

describe('EventService domain invariants', () => {
  const fixedNow = new Date('2026-12-13T12:00:00.000Z');

  it('rejects creating an event with a past or current timestamp', async () => {
    const repo = createMockEventRepo();
    const service = new EventService(repo);

    await expect(
      service.createEvent(
        {
          eventCode: 'PAST-1',
          name: 'Past Event',
          venue: 'Hall',
          category: 'concert',
          dateTime: new Date('2026-12-13T12:00:00.000Z'),
          ticketPrice: 20,
          seatsAvailable: 10,
        },
        'u1',
        fixedNow,
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: 'PAST_EVENT_DATE' });

    expect(repo.create).not.toHaveBeenCalled();
  });

  it('throws 404 EVENT_NOT_FOUND when updating, deleting, or adding seats to missing event', async () => {
    const repo = createMockEventRepo();
    const service = new EventService(repo);

    await expect(
      service.updateEvent('507f1f77bcf86cd799439011', { name: 'New' }, fixedNow),
    ).rejects.toMatchObject({ statusCode: 404, code: 'EVENT_NOT_FOUND' });

    await expect(service.deleteEvent('507f1f77bcf86cd799439011')).rejects.toMatchObject({
      statusCode: 404,
      code: 'EVENT_NOT_FOUND',
    });

    await expect(service.addSeats('507f1f77bcf86cd799439011', 10)).rejects.toMatchObject({
      statusCode: 404,
      code: 'EVENT_NOT_FOUND',
    });
  });

  it('rejects updating event dateTime to the past', async () => {
    const repo = createMockEventRepo();
    vi.mocked(repo.findById).mockResolvedValueOnce({
      id: 'e1',
      eventCode: 'EVT-1',
      name: 'Event',
      venue: 'Venue',
      category: 'concert',
      dateTime: '2026-12-20T18:00:00.000Z',
      ticketPrice: 50,
      seatsAvailable: 20,
    });
    const service = new EventService(repo);

    await expect(
      service.updateEvent('e1', { dateTime: new Date('2026-12-10T00:00:00.000Z') }, fixedNow),
    ).rejects.toMatchObject({ statusCode: 400, code: 'PAST_EVENT_DATE' });
  });

  it('short-circuits searchEvents to [] when endDate is in the past', async () => {
    const repo = createMockEventRepo();
    const service = new EventService(repo);

    const results = await service.searchEvents(
      {
        name: undefined,
        venue: undefined,
        category: undefined,
        startDate: undefined,
        endDate: new Date('2026-12-01T00:00:00.000Z'),
        minPrice: undefined,
        maxPrice: undefined,
      },
      fixedNow,
    );

    expect(results).toEqual([]);
    expect(repo.searchUpcoming).not.toHaveBeenCalled();
  });
});
