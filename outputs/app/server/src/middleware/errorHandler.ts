import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { DatabaseError } from 'pg';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    const messages = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
    res.status(400).json({ error: `Validation error: ${messages}` });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({ error: 'Token has expired' });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }

  // PostgreSQL unique constraint violation
  if (err instanceof DatabaseError && err.code === '23505') {
    const field = err.detail?.match(/\((.+?)\)/)?.[1] ?? 'field';
    res.status(409).json({ error: `Unique constraint violation on: ${field}` });
    return;
  }

  if (err instanceof Error) {
    res.status(500).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'An unexpected error occurred' });
}
