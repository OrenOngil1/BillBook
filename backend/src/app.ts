import { env } from './env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import healthRouter from './routes/healthRoutes.js';
import groupsRouter from './routes/groupsRoutes.js';
import authRouter from './routes/authRoutes.js';
import usersRouter from './routes/usersRoutes.js';
import invitesRouter from './routes/invitesRoutes.js'
import adminrouter from './routes/adminRoutes.js';
import { pinoHttp } from 'pino-http';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter, authLimiter } from './middleware/rateLimiter.js';
import { logger } from './logger.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(pinoHttp({ logger }));

app.use(healthRouter);

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

app.use(cookieParser());
app.use(express.json({ limit: "10kb" }));

app.use('/api/auth', authRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/users', usersRouter);
app.use('/api/invites', invitesRouter);
app.use('/api/admin', adminrouter);

app.use(errorHandler);