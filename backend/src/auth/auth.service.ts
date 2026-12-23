import bcrypt from 'bcrypt';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import type { AuthenticatedUser, UserRole } from './auth.types.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthToken {
  token: string;
  expiresAt: string;
  user: PublicUser;
}

async function createSessionToken(
  database: PrismaClient,
  user: PublicUser,
): Promise<AuthToken> {
  const expiresAt = new Date(Date.now() + env.JWT_TTL_SECONDS * 1000);
  const session = await database.session.create({
    data: { userId: user.id, expiresAt },
  });
  const token = jwt.sign({ jti: session.id }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: env.JWT_TTL_SECONDS,
  });

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    user,
  };
}

export async function login(
  database: PrismaClient,
  email: string,
  password: string,
): Promise<AuthToken> {
  const user = await database.user.findUnique({ where: { email } });
  const passwordMatches = user
    ? await bcrypt.compare(password, user.passwordHash)
    : false;
  if (!user || !passwordMatches) {
    throw new AppError(
      401,
      'INVALID_CREDENTIALS',
      'Email or password is incorrect.',
    );
  }

  return createSessionToken(database, {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
}

export async function register(
  database: PrismaClient,
  name: string,
  email: string,
  password: string,
): Promise<AuthToken> {
  const existing = await database.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      409,
      'EMAIL_TAKEN',
      'An account with this email address already exists.',
    );
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await database.user.create({
    data: {
      name,
      email,
      passwordHash,
      // Public self-registration always receives the standard USER role.
      // Only an existing ADMIN can promote a user to ADMIN.
      role: 'USER',
    },
    select: { id: true, name: true, email: true, role: true },
  });

  return createSessionToken(database, user);
}

export async function resolveToken(
  database: PrismaClient,
  token: string,
): Promise<AuthenticatedUser> {
  let claims: JwtPayload;
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    if (typeof decoded === 'string') {
      throw new Error('Unexpected token payload.');
    }
    claims = decoded;
  } catch (error) {
    const isExpired =
      error instanceof jwt.TokenExpiredError ||
      (typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        error.name === 'TokenExpiredError');
    throw new AppError(
      401,
      isExpired ? 'TOKEN_EXPIRED' : 'UNAUTHENTICATED',
      isExpired
        ? 'Your session has expired. Please sign in again.'
        : 'A valid access token is required.',
    );
  }

  if (typeof claims.sub !== 'string' || typeof claims.jti !== 'string') {
    throw new AppError(
      401,
      'UNAUTHENTICATED',
      'A valid access token is required.',
    );
  }

  const session = await database.session.findFirst({
    where: {
      id: claims.jti,
      userId: claims.sub,
      expiresAt: { gt: new Date() },
      revokedAt: null,
    },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });
  if (!session) {
    throw new AppError(
      401,
      'SESSION_EXPIRED',
      'Your session is no longer active. Please sign in again.',
    );
  }

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt,
  };
}
