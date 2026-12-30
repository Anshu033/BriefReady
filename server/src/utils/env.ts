import 'dotenv/config';
import crypto from 'node:crypto';

const production = process.env.NODE_ENV === 'production';
let jwtSecret = process.env.JWT_SECRET ?? '';
if (jwtSecret.length < 32) {
  if (production) throw new Error('JWT_SECRET must be set and at least 32 characters long in production.');
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[env] JWT_SECRET not set: using a temporary secret. Sessions reset on restart.');
}
if (production && !process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production.');

export const env = {
  production,
  port: Number(process.env.PORT ?? 5000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/briefready',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, '')),
  geminiKey: process.env.GEMINI_API_KEY?.trim() ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
  geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.5-flash-lite',
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS ?? 30_000),
  geminiBaseUrl: process.env.GEMINI_BASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? '',
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT ?? 50),
};
