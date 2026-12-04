import type { Request, Response } from 'express';
import { getDatabaseMode } from '../config/db.ts';
import { isAIConfigured } from '../config/gemini.ts';

export const getHealth = (_req: Request, res: Response): void => {
  res.json({
    status: 'ok',
    database: getDatabaseMode(),
    aiConfigured: isAIConfigured(),
    timestamp: new Date().toISOString(),
  });
};
