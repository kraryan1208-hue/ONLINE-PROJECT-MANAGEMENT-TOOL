/**
 * Online Project Management Tool — server entry point.
 *
 *  1. Connects to MySQL (see server/db.ts for configuration)
 *  2. Creates the tables if they don't exist and seeds demo data into an empty database
 *  3. Serves the REST API (server/app.ts) and the React frontend (Vite in dev, dist/ in production)
 */
import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createPool, dbConfigFromEnv, waitForDatabase, migrate, seedIfEmpty } from './server/db.js';
import { createApp, purgeExpiredSessions } from './server/app.js';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const config = dbConfigFromEnv();
  const db = createPool(config);

  await waitForDatabase(db);
  await migrate(db);
  const seeded = await seedIfEmpty(db);
  console.log(
    `[db] Connected to MySQL ${config.host}:${config.port}/${config.database}${seeded ? ' (demo data seeded)' : ''}`
  );

  // Remove expired login sessions every 15 minutes
  const purge = () => purgeExpiredSessions(db).catch((e) => console.error('[db] Session cleanup failed:', e.message));
  purge();
  setInterval(purge, 15 * 60 * 1000).unref();

  const app = createApp(db);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.resolve(distPath, 'index.html')));
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Online Project Management Tool running at http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close();
    db.end().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error(`\n[server] Failed to start:\n  ${err.message}\n`);
  process.exit(1);
});
