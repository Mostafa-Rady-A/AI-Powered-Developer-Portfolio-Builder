import path from 'path';
import dotenv from 'dotenv';
import { connectDB } from './config/db.ts';
import { createApp } from './app.ts';
import { getPort } from './config/env.ts';

dotenv.config({ path: path.resolve(import.meta.dirname, '../../.env') });

async function startServer(): Promise<void> {
  await connectDB();

  const app = await createApp();

  app.listen(getPort(), '0.0.0.0', () => {
    console.log(`FolioForge server listening on http://localhost:${getPort()}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
