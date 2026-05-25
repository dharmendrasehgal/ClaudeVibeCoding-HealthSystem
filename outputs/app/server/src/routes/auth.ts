import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { eq, and, gt } from 'drizzle-orm';

import { db } from '../lib/db';
import {
  users,
  patientProfiles,
  doctorProfiles,
  hodProfiles,
  otpCodes,
} from '../db/schema';
import { Role } from '../types/prisma-enums';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { sendOTPEmail } from '../lib/email';
import { authenticate, AuthenticatedRequest } from '../middleware/authenticate';
import { logAction } from '../lib/audit';

const router = Router();

// ── Schemas ───────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(Role),
  name: z.string().min(1),
  phone: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });
const forgotPasswordSchema = z.object({ email: z.string().email() });

const verifyOtpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
});

const resetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  newPassword: z.string().min(6),
});

// ── POST /auth/register ───────────────────────────────────────────────────────

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, role, name, phone } = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await db.transaction(async (tx) => {
      const [newUser] = await tx
        .insert(users)
        .values({ email, passwordHash, role, phone: phone ?? null })
        .returning({ id: users.id, email: users.email, role: users.role });

      if (role === Role.PATIENT) {
        await tx.insert(patientProfiles).values({ userId: newUser.id, name });
      } else if (role === Role.DOCTOR) {
        await tx.insert(doctorProfiles).values({ userId: newUser.id, name });
      } else if (role === Role.HOD) {
        await tx.insert(hodProfiles).values({ userId: newUser.id, name });
      }

      return newUser;
    });

    await logAction(user.id, 'REGISTER', 'User', user.id, { role, email });
    res.status(201).json({ message: 'User registered successfully', user });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/login ──────────────────────────────────────────────────────────

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        role: users.role,
        isActive: users.isActive,
        themePreference: users.themePreference,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const accessToken = signAccessToken(user.id, user.role as Role);
    const refreshToken = signRefreshToken(user.id);

    await logAction(user.id, 'LOGIN', 'User', user.id);
    res.json({
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, role: user.role, themePreference: user.themePreference },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/refresh ────────────────────────────────────────────────────────

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const payload = verifyRefreshToken(refreshToken);

    const [user] = await db
      .select({ id: users.id, role: users.role, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'User not found or inactive' });
      return;
    }

    const newAccessToken = signAccessToken(user.id, user.role as Role);
    const newRefreshToken = signRefreshToken(user.id);

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/logout ─────────────────────────────────────────────────────────

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    refreshSchema.parse(req.body);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/forgot-password ────────────────────────────────────────────────

router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);

    const [user] = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      res.json({ message: 'If that email is registered, an OTP has been sent.' });
      return;
    }

    const otp = Math.floor(100_000 + Math.random() * 900_000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.insert(otpCodes).values({ userId: user.id, code: otp, expiresAt });

    const [patientProfile] = await db
      .select({ name: patientProfiles.name })
      .from(patientProfiles)
      .where(eq(patientProfiles.userId, user.id))
      .limit(1);
    const [doctorProfile] = await db
      .select({ name: doctorProfiles.name })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.userId, user.id))
      .limit(1);
    const [hodProfile] = await db
      .select({ name: hodProfiles.name })
      .from(hodProfiles)
      .where(eq(hodProfiles.userId, user.id))
      .limit(1);

    const name = patientProfile?.name || doctorProfile?.name || hodProfile?.name || email;
    await sendOTPEmail(email, otp, name);

    res.json({ message: 'If that email is registered, an OTP has been sent.' });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/verify-otp ─────────────────────────────────────────────────────

router.post('/verify-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = verifyOtpSchema.parse(req.body);

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      res.status(400).json({ error: 'Invalid OTP' });
      return;
    }

    const [otpRecord] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.userId, user.id),
          eq(otpCodes.code, otp),
          eq(otpCodes.used, false),
          gt(otpCodes.expiresAt, new Date()),
        ),
      )
      .orderBy(otpCodes.createdAt)
      .limit(1);

    if (!otpRecord) {
      res.status(400).json({ error: 'Invalid or expired OTP' });
      return;
    }

    res.json({ valid: true, userId: user.id });
  } catch (err) {
    next(err);
  }
});

// ── POST /auth/reset-password ─────────────────────────────────────────────────

router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp, newPassword } = resetPasswordSchema.parse(req.body);

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const [otpRecord] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.userId, user.id),
          eq(otpCodes.code, otp),
          eq(otpCodes.used, false),
          gt(otpCodes.expiresAt, new Date()),
        ),
      )
      .orderBy(otpCodes.createdAt)
      .limit(1);

    if (!otpRecord) {
      res.status(400).json({ error: 'Invalid or expired OTP' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, user.id));
      await tx
        .update(otpCodes)
        .set({ used: true })
        .where(eq(otpCodes.id, otpRecord.id));
    });

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    next(err);
  }
});

// ── PATCH /auth/me ────────────────────────────────────────────────────────────

const updateMeSchema = z.object({
  phone: z.string().optional(),
});

router.patch('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { phone } = updateMeSchema.parse(req.body);

    const [updated] = await db
      .update(users)
      .set({ phone: phone ?? null, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({ id: users.id, email: users.email, role: users.role, phone: users.phone });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
