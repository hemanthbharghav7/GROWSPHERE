import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { getInsightsData, getOverviewData } from './analytics.js';
import { clearAllData, db } from './db.js';
import authRouter, { requireAuth } from './routes/auth.js';
import decisionsRouter from './routes/decisions.js';
import departmentsRouter from './routes/departments.js';
import goalsRouter from './routes/goals.js';
import ownersRouter from './routes/owners.js';
import paymentsRouter from './routes/payments.js';
import tasksRouter from './routes/tasks.js';
import teamRouter from './routes/team.js';
import transactionsRouter from './routes/transactions.js';
import { HttpError } from './validation.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : true;
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ ok: true, status: 'ready' });
  });

  app.use('/api/auth', authRouter);

  app.get('/api/overview', requireAuth, (req, res) => {
    res.json(getOverviewData(req.user.id));
  });

  app.get('/api/insights', requireAuth, (req, res) => {
    res.json(getInsightsData(req.user.id));
  });

  app.use('/api/departments', requireAuth, departmentsRouter);
  app.use('/api/transactions', requireAuth, transactionsRouter);
  app.use('/api/payments', requireAuth, paymentsRouter);
  app.use('/api/owners', requireAuth, ownersRouter);
  app.use('/api/decisions', requireAuth, decisionsRouter);
  app.use('/api/tasks', requireAuth, tasksRouter);
  app.use('/api/team', requireAuth, teamRouter);
  app.use('/api/goals', requireAuth, goalsRouter);

  app.post('/api/data/clear', requireAuth, (req, res) => {
    clearAllData(req.user.id);
    res.json({ ok: true, message: 'All workspace data cleared' });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        return next();
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
      return next();
    });
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body' });
    }
    console.error('Unhandled server error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const PORT = Number(process.env.PORT) || 3001;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`GrowSphere server listening on port ${PORT}`);
  });
}
