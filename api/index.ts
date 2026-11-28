/**
 * Vercel serverless entry point for the REST API.
 * vercel.json rewrites every /api/* request here; the React app is served as static files from dist/.
 *
 * Required Vercel environment variables: DATABASE_URL (or DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME)
 * and DB_SSL=true for cloud MySQL. See DEPLOY.md.
 */
import type { IncomingMessage, ServerResponse } from 'http';
import { createPool, dbConfigFromEnv, migrate, seedIfEmpty } from '../server/db.js';
import { createApp } from '../server/app.js';

let ready: Promise<ReturnType<typeof createApp>> | null = null;

function init() {
  // A small pool per function instance keeps cloud MySQL connection limits safe
  const db = createPool({ connectionLimit: 3, ...dbConfigFromEnv() });
  return (async () => {
    await migrate(db);
    await seedIfEmpty(db);
    return createApp(db);
  })();
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (!ready) ready = init();
    const app = await ready;
    app(req as any, res as any);
  } catch (err: any) {
    ready = null; // retry the database connection on the next request
    console.error('[api] Startup failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'The server could not connect to the database. Check the DATABASE_URL setting.' }));
  }
}
