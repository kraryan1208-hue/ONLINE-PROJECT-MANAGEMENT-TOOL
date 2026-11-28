/**
 * Vercel serverless entry point for the REST API.
 * vercel.json rewrites every /api/* request here; the React app is served as static files from dist/.
 *
 * - With DATABASE_URL (or DB_HOST) set: real MySQL backend (server/app.ts).
 * - Without a database, or with DEMO_MODE=true: demo mode with built-in demo data (server/demoApp.ts),
 *   so the demo logins work immediately after deploying.
 */
import type { IncomingMessage, ServerResponse } from 'http';
import { createPool, dbConfigFromEnv, migrate, seedIfEmpty } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createDemoApp } from '../server/demoApp.js';

type Handler = (req: any, res: any) => void;

const useDemo = process.env.DEMO_MODE === 'true' || !(process.env.DATABASE_URL || process.env.DB_HOST);

let ready: Promise<Handler> | null = null;

function init(): Promise<Handler> {
  if (useDemo) return Promise.resolve(createDemoApp());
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
    app(req, res);
  } catch (err: any) {
    ready = null; // retry the database connection on the next request
    console.error('[api] Startup failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'The server could not connect to the database. Check the DATABASE_URL setting.' }));
  }
}
