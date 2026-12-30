import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import { env } from './utils/env.js';
import { createApp } from './app.js';

try {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10_000 });
} catch (e) {
  console.error('Could not connect to MongoDB. Check MONGODB_URI.', (e as Error).message);
  process.exit(1);
}
const server = createApp().listen(env.port, () => console.log(`BriefReady API on :${env.port} (AI mode: ${env.geminiKey ? 'gemini' : 'DEMO, no AI calls'})`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.close(() => void mongoose.disconnect().then(() => process.exit(0))));
