import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';

import { db, pool } from './lib/db';
import { users } from './db/schema';
import { Role } from './types/prisma-enums';
import { errorHandler } from './middleware/errorHandler';

import authRouter from './routes/auth';
import patientRouter from './routes/patient';
import doctorRouter from './routes/doctor';
import hodRouter from './routes/hod';
import adminRouter from './routes/admin';
import assistantRouter from './routes/assistant';
import llmRouter from './routes/llm';
import settingsRouter from './routes/settings';

const app = express();
const httpServer = http.createServer(app);

// ── Socket.io ─────────────────────────────────────────────────────────────────

const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  socket.on('join-patient-room', (patientId: string) => {
    socket.join(`patient:${patientId}`);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(
  cors({
    origin: process.env.NODE_ENV === 'production' ? false : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────

app.use('/api/settings', settingsRouter);
app.use('/auth', authRouter);
app.use('/api/patient', patientRouter);
app.use('/api/doctor', doctorRouter);
app.use('/api/hod', hodRouter);
app.use('/api/admin', adminRouter);
app.use('/api/assistant', assistantRouter);
app.use('/api/llm', llmRouter);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(errorHandler);

// ── Startup ───────────────────────────────────────────────────────────────────

async function bootstrap() {
  try {
    await pool.connect();
    console.log('[Database] Connected to PostgreSQL');

    const [adminExists] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, 'admin@clinic.com'))
      .limit(1);

    if (!adminExists) {
      const passwordHash = await bcrypt.hash('password@123', 12);
      await db.insert(users).values({
        email: 'admin@clinic.com',
        passwordHash,
        role: Role.ADMIN,
      });
      console.log('[Startup] Default admin user created: admin@clinic.com');
    }

    const port = parseInt(process.env.PORT ?? '4000', 10);
    httpServer.listen(port, () => {
      console.log(`[Server] Listening on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('[Startup] Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();

export { io };
