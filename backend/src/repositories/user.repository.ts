import type { AuthenticatedUser, UserRole } from '../constants/roles';
import { UserModel } from '../models/user.model';

export interface UserRecord extends AuthenticatedUser {
  passwordHash?: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface UserRepository {
  findByEmail(email: string): Promise<AuthenticatedUser | null>;
  findByEmailWithPassword(
    email: string,
  ): Promise<(AuthenticatedUser & { passwordHash: string }) | null>;
  findById(id: string): Promise<AuthenticatedUser | null>;
  create(input: CreateUserInput): Promise<AuthenticatedUser>;
}

function toAuthenticatedUser(doc: {
  _id: unknown;
  name: string;
  email: string;
  role: UserRole;
}): AuthenticatedUser {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    role: doc.role,
  };
}

export class MongooseUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<AuthenticatedUser | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() }).lean();
    return doc ? toAuthenticatedUser(doc) : null;
  }

  async findByEmailWithPassword(
    email: string,
  ): Promise<(AuthenticatedUser & { passwordHash: string }) | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() })
      .select('+passwordHash')
      .lean();
    if (!doc) {
      return null;
    }
    return {
      ...toAuthenticatedUser(doc),
      passwordHash: doc.passwordHash,
    };
  }

  async findById(id: string): Promise<AuthenticatedUser | null> {
    const doc = await UserModel.findById(id).lean();
    return doc ? toAuthenticatedUser(doc) : null;
  }

  async create(input: CreateUserInput): Promise<AuthenticatedUser> {
    const doc = await UserModel.create({
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash: input.passwordHash,
      role: input.role,
    });
    return toAuthenticatedUser(doc);
  }
}
