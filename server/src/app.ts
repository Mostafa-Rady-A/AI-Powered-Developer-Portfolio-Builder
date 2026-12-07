import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { apiRouter } from './routes/api.ts';
import { isProduction } from './config/env.ts';

export async function createApp(): Promise<ReturnType<typeof express>> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.use('/api', apiRouter);

  if (isProduction()) {
    const distPath = path.resolve(import.meta.dirname, '../../client/dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      root: path.resolve(import.meta.dirname, '../../client'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}
