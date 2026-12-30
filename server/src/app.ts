import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './utils/env.js';
import { routes } from './routes/index.js';
import { errorHandler } from './middleware/index.js';
import { liveAI } from './ai/gemini.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.production ? 1 : false);
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigins, exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => {
    const db = mongoose.connection.readyState === 1;
    res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', database: db ? 'connected' : 'disconnected', aiMode: liveAI() ? 'gemini' : 'demo', model: liveAI() ? env.geminiModel : null });
  });
  app.use('/api', routes());
  app.use((_req, res) => void res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  return app;
}
