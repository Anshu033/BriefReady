import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../utils/env.js';
import { HttpError } from '../utils/http.js';
import { User } from '../models/index.js';

declare global { namespace Express { interface Request { userId: string; userName: string } } }

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Please sign in to continue');
  let payload: { sub: string; v: number };
  try { payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as unknown as typeof payload; }
  catch { throw new HttpError(401, 'Your session has expired. Please sign in again'); }
  const user = await User.findById(payload.sub).select('name tokenVersion').lean();
  if (!user || user.tokenVersion !== payload.v) throw new HttpError(401, 'Your session has ended. Please sign in again');
  req.userId = payload.sub;
  req.userName = user.name;
  next();
}

export const body = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => {
  const r = schema.safeParse(value ?? {});
  if (!r.success) throw new HttpError(400, r.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; '));
  return r.data;
};

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'Request is too large' });
  if (err?.name === 'CastError') return void res.status(400).json({ error: 'Invalid id' });
  if (err?.name === 'ValidationError') return void res.status(400).json({ error: err.message });
  if (err?.code === 11000) return void res.status(409).json({ error: 'That record already exists' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again' });
}
