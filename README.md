# RentEase

RentEase is a responsive furniture and appliance rental marketplace. The application includes catalog browsing, product details, cart and checkout, renter rental management, maintenance status, vendor inventory navigation, and an admin analytics dashboard.

## Run locally

```powershell
npm install
npm run dev
```

### MongoDB setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to a running MongoDB database (local MongoDB or MongoDB Atlas).
3. Set a strong `JWT_SECRET`.
4. Run `npm install`.
5. Seed the clearly labeled sample catalog with `npm run seed:demo`.
6. Run `npm run dev`.

- Frontend: http://localhost:5173
- API: http://localhost:4000

Authentication, catalog, and dashboard data use MongoDB + Mongoose. A standalone local MongoDB server is supported; a replica set is not required. The `seed:demo` command inserts clearly identified sample product documents. Set SMTP variables in `.env` to deliver production password-reset email; without SMTP the development flow returns a one-time reset token in the app.

## Tests and load checks

```powershell
npm test
npx playwright install chromium
npm run test:e2e
npm run test:load
```

The browser suite launches an isolated API and Vite server, then uses Chromium and axe-core to audit public pages, renter checkout/profile/rentals, the platform-admin dashboard, dialogs, mobile layouts, and color contrast. It requires MongoDB. Set `E2E_DATABASE_URL` to a dedicated database whose name includes `test`; otherwise the runner derives `<DATABASE_NAME>_e2e_test` from `DATABASE_URL`. It refuses `NODE_ENV=production`, and cleans up only its named test fixtures.

The load check uses `LOAD_TEST_DATABASE_URL` when set; otherwise it derives a separate `<DATABASE_NAME>_loadtest` database from `DATABASE_URL`. The database name must include `test` or `loadtest`, and the check refuses to run with `NODE_ENV=production`. By default it runs 5,000 catalog reads at 50 concurrent workers at the same time as 60 checkout attempts (five product races, 12 requests each, four units available per product). Override the workload with `LOAD_TEST_CATALOG_REQUESTS` (30–10,000), `LOAD_TEST_CATALOG_CONCURRENCY` (1–100), `LOAD_TEST_CHECKOUT_ROUNDS` (1–20), and `LOAD_TEST_AVAILABLE_STOCK` (1–11). It reports p50/p95 latency and throughput and removes its temporary records. This synthetic run is a repeatable stress profile, not a production-capacity guarantee; use representative traffic and an isolated staging database for deployment sizing. Never point it at production data.
