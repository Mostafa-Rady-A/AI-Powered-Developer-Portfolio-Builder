import type { Request, Response } from 'express';
import { analyzeGitHubUser } from '../services/githubService.ts';

export const analyzeGithubProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const analysis = await analyzeGitHubUser(req.params.username);
    res.json(analysis);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze GitHub profile.';
    const status = message.includes('not found') ? 404 : message.includes('rate limit') ? 429 : 400;
    res.status(status).json({ error: message });
  }
};
