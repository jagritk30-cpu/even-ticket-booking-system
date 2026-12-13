import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import { MongooseUserRepository, type UserRepository } from '../repositories/user.repository';

const seedEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  ADMIN_NAME: z.string().trim().min(2).max(80).default('System Admin'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email('ADMIN_EMAIL must be a valid email'),
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
});

export interface SeedAdminResult {
  status: 'created' | 'already_exists';
  email: string;
}

/**
 * Development-only admin bootstrap helper.
 * Idempotently creates the initial admin account and refuses to escalate an existing user.
 */
export async function seedAdminUser(
  userRepository: UserRepository,
  input: { name: string; email: string; password: string; nodeEnv: string },
): Promise<SeedAdminResult> {
  if (input.nodeEnv === 'production') {
    throw new Error('Development-only admin seed command cannot run when NODE_ENV=production');
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await userRepository.findByEmail(normalizedEmail);
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(`Refusing to promote existing standard user (${normalizedEmail}) to admin`);
    }
    return { status: 'already_exists', email: normalizedEmail };
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  await userRepository.create({
    name: input.name,
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
  });

  return { status: 'created', email: normalizedEmail };
}

async function main(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid seed configuration: ${details}`);
  }

  const env = parsed.data;
  await mongoose.connect(env.MONGODB_URI);

  try {
    const result = await seedAdminUser(new MongooseUserRepository(), {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      nodeEnv: env.NODE_ENV,
    });
    console.log(
      result.status === 'created'
        ? `Created development admin account: ${result.email}`
        : `Development admin account already exists: ${result.email}`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  void main().catch((err: unknown) => {
    console.error('Admin seed failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
