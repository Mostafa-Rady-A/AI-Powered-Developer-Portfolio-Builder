import type { Request, Response } from 'express';
import { portfolioRepository } from '../config/db.ts';
import type { AuthenticatedRequest } from '../middlewares/auth.ts';
import type { PortfolioDocument } from '../../../client/src/types/portfolio.ts';

export const listPortfolios = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const list = await portfolioRepository.findAllByUser(req.authUser!.id);
    res.json(list);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to list portfolios.';
    res.status(500).json({ error: message });
  }
};

export const getPortfolio = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const result = await portfolioRepository.findByIdForUser(req.params.id, req.authUser!.id);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Portfolio not found.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'You do not have access to this portfolio.' });
      return;
    }
    res.json(result.doc);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load portfolio.';
    res.status(500).json({ error: message });
  }
};

export const createPortfolio = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const payload = req.body as Omit<PortfolioDocument, 'id' | 'createdAt' | 'updatedAt'>;
    if (!payload?.username || !payload?.profile || !payload?.templateId) {
      res.status(400).json({ error: 'Missing required portfolio fields.' });
      return;
    }
    const created = await portfolioRepository.create({
      ...payload,
      userId: req.authUser!.id,
    });
    res.status(201).json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save portfolio.';
    res.status(500).json({ error: message });
  }
};

export const updatePortfolio = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const updates = { ...req.body } as Partial<PortfolioDocument>;
    delete updates.id;
    delete updates.userId;
    delete updates.createdAt;
    delete updates.updatedAt;

    const result = await portfolioRepository.updateForUser(
      req.params.id,
      req.authUser!.id,
      updates
    );
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Portfolio not found.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'You do not have permission to edit this portfolio.' });
      return;
    }
    res.json(result.doc);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update portfolio.';
    res.status(500).json({ error: message });
  }
};

export const deletePortfolio = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const status = await portfolioRepository.removeForUser(req.params.id, req.authUser!.id);
    if (status === 'not_found') {
      res.status(404).json({ error: 'Portfolio not found.' });
      return;
    }
    if (status === 'forbidden') {
      res.status(403).json({ error: 'You do not have permission to delete this portfolio.' });
      return;
    }
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete portfolio.';
    res.status(500).json({ error: message });
  }
};
