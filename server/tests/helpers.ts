import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

export async function start(db: string, vars: Record<string, string> = {}) {
  Object.assign(process.env, { JWT_SECRET: 'test-secret-'.repeat(4), AUTH_RATE_LIMIT: '1000', GEMINI_API_KEY: '', REDIS_URL: '', ...vars });
  const { default: mongoose } = await import('mongoose');
  const { createApp } = await import('../src/app.js');
  const uri = (process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017') + '/' + db;
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const server: Server = createApp().listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  async function api(method: string, url: string, body?: unknown, token?: string) {
    const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, type, body: type.includes('json') ? await res.json() as any : Buffer.from(await res.arrayBuffer()) as any };
  }
  const stop = async () => {
    server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    await (await import('../src/utils/cache.js')).cacheClose();
  };
  return { api, stop };
}
