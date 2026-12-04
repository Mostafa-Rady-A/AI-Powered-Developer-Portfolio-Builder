import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.ts';
import { getHealth } from '../controllers/healthController.ts';
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  getResetEmailConfigured,
  getCurrentUser,
} from '../controllers/authController.ts';
import { analyzeGithubProfile } from '../controllers/githubController.ts';
import { optimizePortfolio } from '../controllers/aiController.ts';
import {
  listPortfolios,
  getPortfolio,
  createPortfolio,
  updatePortfolio,
  deletePortfolio,
} from '../controllers/portfolioController.ts';

export const apiRouter = Router();

apiRouter.get('/health', getHealth);
apiRouter.post('/auth/register', register);
apiRouter.post('/auth/login', login);
apiRouter.post('/auth/forgot-password', forgotPassword);
apiRouter.post('/auth/reset-password', resetPassword);
apiRouter.get('/auth/reset-email-configured', getResetEmailConfigured);
apiRouter.get('/auth/me', requireAuth, getCurrentUser);
apiRouter.get('/github/analyze/:username', requireAuth, analyzeGithubProfile);
apiRouter.post('/ai/optimize', requireAuth, optimizePortfolio);
apiRouter.get('/portfolios', requireAuth, listPortfolios);
apiRouter.get('/portfolios/:id', requireAuth, getPortfolio);
apiRouter.post('/portfolios', requireAuth, createPortfolio);
apiRouter.put('/portfolios/:id', requireAuth, updatePortfolio);
apiRouter.delete('/portfolios/:id', requireAuth, deletePortfolio);
