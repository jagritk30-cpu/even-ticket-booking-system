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

function futureIso(daysFromNow: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(18, 0, 0, 0);
  return date.toISOString();
}

function pastIso(daysAgo: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(12, 0, 0, 0);
  return date.toISOString();
}

describe('Bookings & Cancellation Integration with Replica-Set Transactions (TDD)', () => {
  const env = parseEnv({ NODE_ENV: 'test' });
  const app = createApp(env);

  let adminToken = '';
  let adminId = '';
  let aliceToken = '';
  let aliceId = '';
  let bobToken = '';
  let bobId = '';

  beforeAll(async () => {
    await connectTestDb('bookings');
    await Promise.all([
      UserModel.syncIndexes(),
      EventModel.syncIndexes(),
      BookingModel.syncIndexes(),
    ]);

    const rsCheck = await mongoose.connection.db!.admin().command({ hello: 1 });
    expect(rsCheck.setName).toBe('rs0');
  });

  beforeEach(async () => {
    await clearTestDb();

    const adminHash = await bcrypt.hash('AdminPassword123!', 10);
    const admin = await UserModel.create({
      name: 'System Admin',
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

    const aliceReg = await request(app).post('/api/auth/register').send({
      name: 'Alice Buyer',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    aliceToken = aliceReg.body.token as string;
    aliceId = aliceReg.body.user.id as string;

    const bobReg = await request(app).post('/api/auth/register').send({
      name: 'Bob Buyer',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    bobToken = bobReg.body.token as string;
    bobId = bobReg.body.user.id as string;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function createUpcomingEvent(
    overrides: Partial<{
      eventCode: string;
      ticketPrice: number;
      seatsAvailable: number;
      dateTime: Date;
    }> = {},
  ) {
    const doc = await EventModel.create({
      eventCode: overrides.eventCode ?? 'EVT-100',
      name: 'Symphony Gala',
      venue: 'Royal Hall',
      category: 'concert',
      dateTime: overrides.dateTime ?? new Date(futureIso(10)),
      ticketPrice: overrides.ticketPrice ?? 49.99,
      seatsAvailable: overrides.seatsAvailable ?? 10,
      createdBy: new mongoose.Types.ObjectId(adminId),
    });
    return doc;
  }

  describe('POST /api/events/:id/book', () => {
    it('books valid tickets, decrements seats, and stores price snapshot, total, timestamp, and confirmed status', async () => {
      const event = await createUpcomingEvent({ ticketPrice: 49.99, seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(String),
        user: aliceId,
        tickets: 3,
        ticketPriceAtBooking: 49.99,
        totalPrice: 149.97,
        status: 'confirmed',
        cancelledAt: null,
      });
      expect(Number.isNaN(Date.parse(res.body.booking.bookedAt))).toBe(false);
      expect(res.body.booking.event).toMatchObject({
        id: String(event._id),
        eventCode: 'EVT-100',
        seatsAvailable: 7,
      });

      // Verify price snapshot survives subsequent admin price update
      await request(app)
        .put(`/api/events/${String(event._id)}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99.0 });

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings[0].ticketPriceAtBooking).toBe(49.99);
      expect(myBookings.body.bookings[0].totalPrice).toBe(149.97);
    });

    it('rejects non-positive or non-integer ticket counts without changing seats', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      for (const badTickets of [0, -1, 1.5, '2', null]) {
        const res = await request(app)
          .post(`/api/events/${String(event._id)}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      const unchanged = await EventModel.findById(event._id);
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('rejects booking attempts exceeding available seats with 409 without altering stock', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 4 });

      const res = await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');

      const unchanged = await EventModel.findById(event._id);
      expect(unchanged?.seatsAvailable).toBe(4);
    });

    it('rejects booking past or already-started events with 400 without altering stock', async () => {
      const pastEvent = await createUpcomingEvent({
        eventCode: 'PAST-BOOK',
        dateTime: new Date(pastIso(1)),
        seatsAvailable: 15,
      });

      const res = await request(app)
        .post(`/api/events/${String(pastEvent._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const unchanged = await EventModel.findById(pastEvent._id);
      expect(unchanged?.seatsAvailable).toBe(15);
    });

    it('rejects unauthenticated booking, listing, and cancellation requests with 401', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      expect(
        (
          await request(app)
            .post(`/api/events/${String(event._id)}/book`)
            .send({ tickets: 1 })
        ).status,
      ).toBe(401);
      expect((await request(app).get('/api/bookings/me')).status).toBe(401);
      expect(
        (await request(app).post('/api/bookings/507f1f77bcf86cd799439011/cancel')).status,
      ).toBe(401);
    });

    it('never oversells or creates negative seats under high concurrent booking pressure', async () => {
      const capacity = 5;
      const event = await createUpcomingEvent({
        eventCode: 'CONC-01',
        seatsAvailable: capacity,
      });
      const eventId = String(event._id);

      const totalRequests = 16;
      const tokens = Array.from({ length: totalRequests }, (_, idx) =>
        idx % 2 === 0 ? aliceToken : bobToken,
      );

      const responses = await Promise.all(
        tokens.map((token) =>
          request(app)
            .post(`/api/events/${eventId}/book`)
            .set('Authorization', `Bearer ${token}`)
            .send({ tickets: 1 }),
        ),
      );

      const succeeded = responses.filter((r) => r.status === 201);
      const rejected = responses.filter((r) => r.status === 409);

      expect(succeeded.length + rejected.length).toBe(totalRequests);
      expect(succeeded).toHaveLength(capacity);
      expect(rejected).toHaveLength(totalRequests - capacity);

      const finalEvent = await EventModel.findById(eventId);
      expect(finalEvent?.seatsAvailable).toBe(0);
      expect(finalEvent?.seatsAvailable).toBeGreaterThanOrEqual(0);

      const confirmedBookings = await BookingModel.find({
        event: event._id,
        status: 'confirmed',
      });
      const totalBookedTickets = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
      expect(totalBookedTickets).toBe(capacity);
    });

    it('preserves stock invariant (seatsRemaining + confirmedTickets === initialCapacity) under mixed multi-ticket concurrency', async () => {
      const capacity = 5;
      const event = await createUpcomingEvent({
        eventCode: 'CONC-MIXED',
        seatsAvailable: capacity,
      });
      const eventId = String(event._id);

      const ticketRequests = [3, 3, 2, 2, 1, 4, 2, 1];
      const responses = await Promise.all(
        ticketRequests.map((tickets, idx) =>
          request(app)
            .post(`/api/events/${eventId}/book`)
            .set('Authorization', `Bearer ${idx % 2 === 0 ? aliceToken : bobToken}`)
            .send({ tickets }),
        ),
      );

      for (const res of responses) {
        expect([201, 409]).toContain(res.status);
      }

      const finalEvent = await EventModel.findById(eventId);
      const remaining = finalEvent!.seatsAvailable;
      expect(remaining).toBeGreaterThanOrEqual(0);

      const confirmedBookings = await BookingModel.find({ event: event._id, status: 'confirmed' });
      const totalBooked = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
      expect(totalBooked).toBeLessThanOrEqual(capacity);
      expect(remaining + totalBooked).toBe(capacity);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('returns only the authenticated user bookings', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 20 });

      await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 4 });

      const aliceRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(aliceRes.status).toBe(200);
      expect(aliceRes.body.bookings).toHaveLength(1);
      expect(aliceRes.body.bookings[0].user).toBe(aliceId);
      expect(aliceRes.body.bookings[0].tickets).toBe(2);

      const bobRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobRes.status).toBe(200);
      expect(bobRes.body.bookings).toHaveLength(1);
      expect(bobRes.body.bookings[0].user).toBe(bobId);
      expect(bobRes.body.bookings[0].tickets).toBe(4);
    });

    it('rejects cancellation by non-owner (even admin) with 403 and leaves seats unchanged', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookingRes = await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });
      const bookingId = bookingRes.body.booking.id as string;

      const bobCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobCancel.status).toBe(403);
      expect(bobCancel.body.error.code).toBe('FORBIDDEN');

      const adminCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);

      const updatedEvent = await EventModel.findById(event._id);
      expect(updatedEvent?.seatsAvailable).toBe(7);
      const bookingDoc = await BookingModel.findById(bookingId);
      expect(bookingDoc?.status).toBe('confirmed');
    });

    it('cancels once, restores exact booked seats, and rejects second or concurrent cancellation', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookingRes = await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookingRes.body.booking.id as string;

      expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(6);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'cancelled',
      });
      expect(cancelRes.body.booking.cancelledAt).not.toBeNull();
      expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(10);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
      expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(10);
    });

    it('prevents double seat restoration when two cancel requests fire concurrently', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookingRes = await request(app)
        .post(`/api/events/${String(event._id)}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookingRes.body.booking.id as string;

      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${aliceToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${aliceToken}`),
      ]);

      const statuses = [r1.status, r2.status].sort();
      expect(statuses).toEqual([200, 409]);
      expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(10);
    });

    it('rejects cancellation after event has started with 400 and leaves booking confirmed', async () => {
      const startedEvent = await createUpcomingEvent({
        eventCode: 'STARTED-01',
        dateTime: new Date(pastIso(1)),
        seatsAvailable: 5,
      });

      const booking = await BookingModel.create({
        user: new mongoose.Types.ObjectId(aliceId),
        event: startedEvent._id,
        tickets: 2,
        ticketPriceAtBooking: 49.99,
        totalPrice: 99.98,
        bookedAt: new Date(pastIso(2)),
        status: 'confirmed',
      });

      const res = await request(app)
        .post(`/api/bookings/${String(booking._id)}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const stillConfirmed = await BookingModel.findById(booking._id);
      expect(stillConfirmed?.status).toBe('confirmed');
      const unchangedEvent = await EventModel.findById(startedEvent._id);
      expect(unchangedEvent?.seatsAvailable).toBe(5);
    });
  });
});
