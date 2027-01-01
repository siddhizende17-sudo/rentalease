import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';
import { getE2EDatabaseUrl } from './e2e/database.js';

const databaseUrl = getE2EDatabaseUrl();
const jwtSecret = process.env.JWT_SECRET?.length >= 32
  ? process.env.JWT_SECRET
  : randomBytes(32).toString('hex');
const apiPort = 4401;
const clientPort = 5174;
const baseURL = `http://127.0.0.1:${clientPort}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  globalSetup: './e2e/global-setup.js',
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  expect: { timeout: 10000 },
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1365, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/start-api.js',
      url: `http://127.0.0.1:${apiPort}/api/v1/health`,
      env: {
        DATABASE_URL: databaseUrl,
        JWT_SECRET: jwtSecret,
        NODE_ENV: 'test',
        PORT: String(apiPort),
      },
      reuseExistingServer: false,
      timeout: 60000,
    },
    {
      command: `vite --host 127.0.0.1 --port ${clientPort} --strictPort`,
      url: baseURL,
      env: {
        API_PROXY_TARGET: `http://127.0.0.1:${apiPort}`,
        NODE_ENV: 'test',
      },
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
