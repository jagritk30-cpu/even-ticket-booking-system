import bcrypt from 'bcryptjs';
import type { AppEnv } from '../config/env';
import type { AuthenticatedUser } from '../constants/roles';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import type { UserRepository } from '../repositories/user.repository';
import { signAuthToken } from '../utils/jwt';
import type { LoginBody, RegisterBody } from '../validators/auth.validator';

export interface AuthResult {
  token: string;
  user: AuthenticatedUser;
}

const BCRYPT_SALT_ROUNDS = 10;

export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly env: Pick<AppEnv, 'JWT_SECRET' | 'JWT_EXPIRES_IN'>,
  ) {}

  async register(input: RegisterBody): Promise<AuthResult> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'DUPLICATE_EMAIL');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const user = await this.userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });

    return {
      token: signAuthToken(
        { sub: user.id, role: user.role },
        this.env.JWT_SECRET,
        this.env.JWT_EXPIRES_IN,
      ),
      user,
    };
  }

  async login(input: LoginBody): Promise<AuthResult> {
    const userWithPassword = await this.userRepository.findByEmailWithPassword(input.email);
    if (!userWithPassword) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(input.password, userWithPassword.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const user: AuthenticatedUser = {
      id: userWithPassword.id,
      name: userWithPassword.name,
      email: userWithPassword.email,
      role: userWithPassword.role,
    };

    return {
      token: signAuthToken(
        { sub: user.id, role: user.role },
        this.env.JWT_SECRET,
        this.env.JWT_EXPIRES_IN,
      ),
      user,
    };
  }
}
