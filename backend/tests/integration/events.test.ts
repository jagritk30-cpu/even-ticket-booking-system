import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { parseEnv } from '../../src/config/env';
import { BookingModel } from '../../src/models/booking.model';
import { EventModel } from '../../src/models/event.model';
import { UserModel } from '../../src/models/user.model';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

function futureIso(daysFromNow: number, hourUtc = 18): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

function pastIso(daysAgo: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(12, 0, 0, 0);
  return date.toISOString();
}

describe('Events API Integration (TDD)', () => {
  const env = parseEnv({ NODE_ENV: 'test' });
  const app = createApp(env);

  let adminToken = '';
  let adminId = '';
  let userToken = '';
  let userId = '';

  beforeAll(async () => {
    await connectTestDb('events');
    await Promise.all([
      UserModel.syncIndexes(),
      EventModel.syncIndexes(),
      BookingModel.syncIndexes(),
    ]);
  });

  beforeEach(async () => {
    await clearTestDb();

    const adminHash = await bcrypt.hash('AdminPassword123!', 10);
    const admin = await UserModel.create({
      name: 'Event Admin',
      email: 'admin@example.com',
      passwordHash: adminHash,
      role: 'admin',
    });
    adminId = String(admin._id);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.token as string;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userToken = userReg.body.token as string;
    userId = userReg.body.user.id as string;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('Admin event creation & RBAC enforcement', () => {
    it('allows admin to create an event with all required fields', async () => {
      const dateTime = futureIso(10);
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'rock-2026',
          name: 'Midnight Rock Live',
          venue: 'Madison Arena',
          category: 'concert',
          dateTime,
          ticketPrice: 75.5,
          seatsAvailable: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toEqual({
        id: expect.any(String),
        eventCode: 'ROCK-2026',
        name: 'Midnight Rock Live',
        venue: 'Madison Arena',
        category: 'concert',
        dateTime,
        ticketPrice: 75.5,
        seatsAvailable: 200,
      });
    });

    it('rejects unauthenticated requests with 401 and standard user write actions with 403', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-01',
          name: 'Tech Summit',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 120,
          seatsAvailable: 50,
        });
      const eventId = created.body.event.id as string;

      expect((await request(app).get('/api/events')).status).toBe(401);

      const userCreate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'HACK-01',
          name: 'Unauthorized Event',
          venue: 'Nowhere',
          category: 'other',
          dateTime: futureIso(5),
          ticketPrice: 10,
          seatsAvailable: 10,
        });
      expect(userCreate.status).toBe(403);

      const userUpdate = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hijacked' });
      expect(userUpdate.status).toBe(403);

      const userDelete = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDelete.status).toBe(403);

      const userAddSeats = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(userAddSeats.status).toBe(403);
    });

    it('enforces unique eventCode on create and update with 409 DUPLICATE_EVENT_CODE', async () => {
      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQ-100',
          name: 'Event One',
          venue: 'Hall A',
          category: 'concert',
          dateTime: futureIso(7),
          ticketPrice: 50,
          seatsAvailable: 100,
        });
      expect(first.status).toBe(201);

      const duplicateCreate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'uniq-100',
          name: 'Duplicate Event',
          venue: 'Hall B',
          category: 'sports',
          dateTime: futureIso(8),
          ticketPrice: 60,
          seatsAvailable: 80,
        });
      expect(duplicateCreate.status).toBe(409);
      expect(duplicateCreate.body.error.code).toBe('DUPLICATE_EVENT_CODE');

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQ-200',
          name: 'Event Two',
          venue: 'Hall C',
          category: 'theatre',
          dateTime: futureIso(9),
          ticketPrice: 40,
          seatsAvailable: 60,
        });
      expect(second.status).toBe(201);
      const secondId = second.body.event.id as string;

      const duplicateUpdate = await request(app)
        .put(`/api/events/${secondId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UNIQ-100' });
      expect(duplicateUpdate.status).toBe(409);
      expect(duplicateUpdate.body.error.code).toBe('DUPLICATE_EVENT_CODE');

      const sameCodeUpdate = await request(app)
        .put(`/api/events/${secondId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UNIQ-200', name: 'Event Two Updated' });
      expect(sameCodeUpdate.status).toBe(200);
      expect(sameCodeUpdate.body.event.name).toBe('Event Two Updated');
    });
  });

  describe('Upcoming event listing & search', () => {
    beforeEach(async () => {
      await EventModel.create([
        {
          eventCode: 'PAST-01',
          name: 'Yesterday Show',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: new Date(pastIso(2)),
          ticketPrice: 30,
          seatsAvailable: 50,
          createdBy: new mongoose.Types.ObjectId(adminId),
        },
        {
          eventCode: 'UP-LATE',
          name: 'Champions Cup Final',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: new Date(futureIso(20)),
          ticketPrice: 150,
          seatsAvailable: 500,
          createdBy: new mongoose.Types.ObjectId(adminId),
        },
        {
          eventCode: 'UP-EARLY',
          name: 'Jazz Night Acoustics',
          venue: 'Blue Note Club',
          category: 'concert',
          dateTime: new Date(futureIso(3)),
          ticketPrice: 45,
          seatsAvailable: 0,
          createdBy: new mongoose.Types.ObjectId(adminId),
        },
        {
          eventCode: 'UP-MID',
          name: 'Cloud Architecture Conf',
          venue: 'Blue Harbor Center',
          category: 'conference',
          dateTime: new Date(futureIso(10)),
          ticketPrice: 95,
          seatsAvailable: 120,
          createdBy: new mongoose.Types.ObjectId(adminId),
        },
      ]);
    });

    it('GET /api/events returns only upcoming events sorted deterministically by dateTime ascending', async () => {
      const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      const codes = (res.body.events as Array<{ eventCode: string }>).map((e) => e.eventCode);
      expect(codes).toEqual(['UP-EARLY', 'UP-MID', 'UP-LATE']);
    });

    it('GET /api/events/search filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(app)
        .get('/api/events/search')
        .query({ name: 'jazz' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-EARLY',
      ]);

      const byVenue = await request(app)
        .get('/api/events/search')
        .query({ venue: 'blue' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-EARLY',
        'UP-MID',
      ]);

      const byCategory = await request(app)
        .get('/api/events/search')
        .query({ category: 'sports' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-LATE',
      ]);

      const byDateRange = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(5), endDate: futureIso(15) })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-MID',
      ]);

      const byPriceRange = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '40', maxPrice: '100' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-EARLY',
        'UP-MID',
      ]);
    });

    it('rejects invalid search date and price ranges with 400 VALIDATION_ERROR', async () => {
      const badDateRange = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(15), endDate: futureIso(5) })
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDateRange.status).toBe(400);
      expect(badDateRange.body.error.code).toBe('VALIDATION_ERROR');

      const badPriceRange = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '200', maxPrice: '50' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPriceRange.status).toBe(400);
      expect(badPriceRange.body.error.code).toBe('VALIDATION_ERROR');

      const negativePrice = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '-10' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(negativePrice.status).toBe(400);

      const badDateFormat = await request(app)
        .get('/api/events/search')
        .query({ startDate: 'not-a-date' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDateFormat.status).toBe(400);

      const impossibleDate = await request(app)
        .get('/api/events/search')
        .query({ startDate: '2026-02-31' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(impossibleDate.status).toBe(400);

      const naiveDatetime = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TZ-ERR',
          name: 'Naive Timestamp',
          venue: 'Hall',
          category: 'concert',
          dateTime: '2026-12-25T18:00:00',
          ticketPrice: 25,
          seatsAvailable: 10,
        });
      expect(naiveDatetime.status).toBe(400);
      expect(naiveDatetime.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Event update, deletion policy & add-seats', () => {
    it('updates event details cleanly', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-01',
          name: 'Original Show',
          venue: 'Venue 1',
          category: 'theatre',
          dateTime: futureIso(12),
          ticketPrice: 40,
          seatsAvailable: 80,
        });
      const eventId = createRes.body.event.id as string;

      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Show',
          ticketPrice: 55.25,
          venue: 'Grand Theatre',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event).toMatchObject({
        id: eventId,
        eventCode: 'UPD-01',
        name: 'Updated Show',
        venue: 'Grand Theatre',
        ticketPrice: 55.25,
        seatsAvailable: 80,
      });
    });

    it('deletes an event with no bookings and rejects deletion when booking history exists', async () => {
      const noBookingsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-FREE',
          name: 'Deletable Event',
          venue: 'Small Room',
          category: 'other',
          dateTime: futureIso(14),
          ticketPrice: 20,
          seatsAvailable: 30,
        });
      const freeEventId = noBookingsRes.body.event.id as string;

      const delOk = await request(app)
        .delete(`/api/events/${freeEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delOk.status).toBe(200);

      const withBookingRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-USED',
          name: 'Booked Event',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureIso(14),
          ticketPrice: 50,
          seatsAvailable: 30,
        });
      const bookedEventId = withBookingRes.body.event.id as string;

      await BookingModel.create({
        user: new mongoose.Types.ObjectId(userId),
        event: new mongoose.Types.ObjectId(bookedEventId),
        tickets: 2,
        ticketPriceAtBooking: 50,
        totalPrice: 100,
        bookedAt: new Date(),
        status: 'confirmed',
      });

      const delBlocked = await request(app)
        .delete(`/api/events/${bookedEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delBlocked.status).toBe(409);
      expect(delBlocked.body.error.code).toBe('EVENT_HAS_BOOKINGS');

      await BookingModel.updateOne({ event: bookedEventId }, { $set: { status: 'cancelled' } });
      const delCancelledBlocked = await request(app)
        .delete(`/api/events/${bookedEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delCancelledBlocked.status).toBe(409);
      expect(delCancelledBlocked.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    });

    it('add-seats accepts only positive whole numbers and increments inventory atomically', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SEAT-01',
          name: 'Seat Test Event',
          venue: 'Arena',
          category: 'sports',
          dateTime: futureIso(10),
          ticketPrice: 35,
          seatsAvailable: 25,
        });
      const eventId = createRes.body.event.id as string;

      for (const invalidSeats of [0, -10, 4.5, 'fifty']) {
        const badRes = await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: invalidSeats });
        expect(badRes.status).toBe(400);
        expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
      }

      const addRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(addRes.status).toBe(200);
      expect(addRes.body.event.seatsAvailable).toBe(75);
    });
  });
});
