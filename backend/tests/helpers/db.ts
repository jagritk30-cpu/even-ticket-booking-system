import mongoose from 'mongoose';

const DEFAULT_TEST_URI = 'mongodb://localhost:27017/event_booking_test';

export async function connectTestDb(suiteName?: string): Promise<void> {
  const baseUri = process.env.MONGODB_TEST_URI ?? DEFAULT_TEST_URI;
  const parsed = new URL(baseUri);
  if (suiteName) {
    const baseDb = parsed.pathname.replace(/^\//, '') || 'event_booking_test';
    parsed.pathname = `/${baseDb}_${suiteName}`;
  }
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(parsed.toString());
  }
}

export async function clearTestDb(): Promise<void> {
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDb(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
