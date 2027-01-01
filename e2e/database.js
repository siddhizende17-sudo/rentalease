import 'dotenv/config';

export function getE2EDatabaseUrl() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Browser tests cannot run with NODE_ENV=production');
  }

  const sourceUrl = process.env.DATABASE_URL;
  if (!sourceUrl && !process.env.E2E_DATABASE_URL) {
    throw new Error('Set DATABASE_URL or E2E_DATABASE_URL before running browser tests');
  }

  const url = new URL(process.env.E2E_DATABASE_URL || sourceUrl);
  let databaseName = decodeURIComponent(url.pathname.slice(1));
  if (!process.env.E2E_DATABASE_URL) {
    if (!databaseName) {
      throw new Error('DATABASE_URL must include a database name to derive the browser-test database');
    }
    databaseName = `${databaseName.replace(/[_-](?:e2e[_-]?)?test$/i, '')}_e2e_test`;
    url.pathname = `/${databaseName}`;
  }

  if (!/(?:^|[_-])(?:e2e[_-]?)?test(?:$|[_-])/i.test(databaseName)) {
    throw new Error('E2E_DATABASE_URL must use a database name containing "test"');
  }

  if (sourceUrl && process.env.E2E_DATABASE_URL) {
    const sourceName = decodeURIComponent(new URL(sourceUrl).pathname.slice(1));
    if (sourceName === databaseName) {
      throw new Error('E2E_DATABASE_URL must not point to the application database');
    }
  }

  return url.toString();
}
