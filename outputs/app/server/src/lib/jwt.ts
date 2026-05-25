import jwt from 'jsonwebtoken';
import { Role } from '../types/prisma-enums';

export interface AccessTokenPayload {
  userId: string;
  role: Role;
}

export interface RefreshTokenPayload {
  userId: string;
}

function getSecret(envVar: string): string {
  const value = process.env[envVar];
  if (!value) throw new Error(`Missing required env var: ${envVar}`);
  return value;
}

export function signAccessToken(userId: string, role: Role): string {
  return jwt.sign(
    { userId, role } as AccessTokenPayload,
    getSecret('JWT_SECRET'),
    { expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as jwt.SignOptions['expiresIn'] }
  );
}

export function signRefreshToken(userId: string): string {
  return jwt.sign(
    { userId } as RefreshTokenPayload,
    getSecret('JWT_REFRESH_SECRET'),
    { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'] }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, getSecret('JWT_SECRET')) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, getSecret('JWT_REFRESH_SECRET')) as RefreshTokenPayload;
}
