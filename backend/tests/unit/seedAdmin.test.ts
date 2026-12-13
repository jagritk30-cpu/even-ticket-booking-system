import { describe, expect, it, vi } from 'vitest';
import type { UserRepository } from '../../src/repositories/user.repository';
import { seedAdminUser } from '../../src/scripts/seedAdmin';

function createMockUserRepo(): UserRepository {
  return {
    findByEmail: vi.fn().mockResolvedValue(null),
    findByEmailWithPassword: vi.fn().mockResolvedValue(null),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockImplementation(async (input) => ({
      id: '507f1f77bcf86cd799439011',
      name: input.name,
      email: input.email,
      role: input.role,
    })),
  };
}

describe('seedAdminUser', () => {
  it('refuses to run in production environment', async () => {
    const repo = createMockUserRepo();

    await expect(
      seedAdminUser(repo, {
        name: 'Admin',
        email: 'admin@example.com',
        password: 'StrongPassword123!',
        nodeEnv: 'production',
      }),
    ).rejects.toThrow(/NODE_ENV=production/);
  });

  it('creates an admin user when absent and hashes password', async () => {
    const repo = createMockUserRepo();

    const result = await seedAdminUser(repo, {
      name: 'System Admin',
      email: 'Admin@Example.com',
      password: 'StrongPassword123!',
      nodeEnv: 'development',
    });

    expect(result).toEqual({ status: 'created', email: 'admin@example.com' });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'admin@example.com',
        role: 'admin',
      }),
    );
  });

  it('is idempotent when admin already exists and refuses to promote standard user', async () => {
    const repo = createMockUserRepo();
    vi.mocked(repo.findByEmail).mockResolvedValueOnce({
      id: '1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
    });

    const existingResult = await seedAdminUser(repo, {
      name: 'Admin',
      email: 'admin@example.com',
      password: 'StrongPassword123!',
      nodeEnv: 'development',
    });
    expect(existingResult).toEqual({ status: 'already_exists', email: 'admin@example.com' });

    vi.mocked(repo.findByEmail).mockResolvedValueOnce({
      id: '2',
      name: 'Standard',
      email: 'user@example.com',
      role: 'user',
    });

    await expect(
      seedAdminUser(repo, {
        name: 'Standard',
        email: 'user@example.com',
        password: 'StrongPassword123!',
        nodeEnv: 'development',
      }),
    ).rejects.toThrow(/Refusing to promote/);
  });
});
