import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { getE2EDatabaseUrl } from './database.js';

process.env.DATABASE_URL = getE2EDatabaseUrl();
process.env.NODE_ENV = 'test';
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
}

const { start } = await import('../server/src/index.js');
await start();
