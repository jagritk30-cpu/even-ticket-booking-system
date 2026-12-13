import mongoose from 'mongoose';

const DEFAULT_TEST_URI = 'mongodb://localhost:27017/event_booking_test';

export async function connectTestDb(): Promise<void> {
  const uri = process.env.MONGODB_TEST_URI ?? DEFAULT_TEST_URI;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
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
