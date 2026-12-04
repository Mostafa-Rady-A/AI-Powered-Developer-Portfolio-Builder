import type { Request, Response } from 'express';
import { optimizePortfolioWithAI } from '../services/aiService.ts';
import type { CareerTrack, PortfolioDocument } from '../../../client/src/types/portfolio.ts';

export const optimizePortfolio = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      profile,
      topRepos,
      languages,
      activity,
      careerTrack,
      profileReadmeExcerpt,
      variationIndex,
    } = req.body as {
      profile?: PortfolioDocument['profile'];
      topRepos?: PortfolioDocument['topRepos'];
      languages?: PortfolioDocument['languages'];
      activity?: PortfolioDocument['activity'];
      careerTrack?: CareerTrack;
      profileReadmeExcerpt?: string;
      variationIndex?: number;
    };

    if (!profile || !Array.isArray(topRepos)) {
      res.status(400).json({ error: 'Missing analyzed GitHub profile or repositories payload.' });
      return;
    }

    const optimized = await optimizePortfolioWithAI({
      profile,
      topRepos,
      languages: languages ?? [],
      activity: activity ?? {
        recentEventsCount: 0,
        pushEventsCount: 0,
        prEventsCount: 0,
        activeDaysLast30: 0,
        totalStars: 0,
        totalForks: 0,
        primaryLanguage: 'General',
        topLanguages: [],
        inferredFocus: 'Software Engineering',
        accountYears: 1,
      },
      careerTrack: careerTrack || activity?.inferredFocus || 'Software Engineering',
      profileReadmeExcerpt,
      variationIndex: typeof variationIndex === 'number' ? variationIndex : 0,
    });

    res.json(optimized);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI optimization failed.';
    const status = message.includes('traffic spike') ? 503 : 500;
    res.status(status).json({ error: message });
  }
};
