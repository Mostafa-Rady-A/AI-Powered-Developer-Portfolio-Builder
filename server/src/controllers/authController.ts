import type { Request, Response } from 'express';
import { toPublicUser, userRepository } from '../config/db.ts';
import { createAuthToken, hashPassword, verifyPassword } from '../services/authService.ts';
import {
  generateResetOtp,
  hashResetOtp,
  isResetRequestThrottled,
  isResetOtpExpired,
  isResetOtpMatching,
  isValidResetPassword,
  MIN_RESET_PASSWORD_LENGTH,
  RESET_OTP_TTL_MINUTES,
  OTP_MAX_ATTEMPTS,
} from '../services/passwordResetService.ts';
import {
  isEmailConfigured,
  sendPasswordResetOtpEmail,
} from '../services/emailService.ts';
import type { AuthenticatedRequest } from '../middlewares/auth.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, githubUsername } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      githubUsername?: string;
    };

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const cleanGithub =
      typeof githubUsername === 'string'
        ? githubUsername.trim().replace(/^@/, '')
        : '';

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = await userRepository.findByEmail(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const created = await userRepository.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(rawPassword),
      githubUsername: cleanGithub || undefined,
    });

    const user = toPublicUser(created);
    const token = createAuthToken({ id: user.id, email: user.email, name: user.name });
    res.status(201).json({ token, user });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    res.status(500).json({ error: message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (!EMAIL_REGEX.test(cleanEmail) || !rawPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const record = await userRepository.findByEmail(cleanEmail);
    if (!record || !verifyPassword(rawPassword, record.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = toPublicUser(record);
    const token = createAuthToken({ id: user.id, email: user.email, name: user.name });
    res.json({ token, user });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sign in failed.';
    res.status(500).json({ error: message });
  }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body as { email?: string };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!EMAIL_REGEX.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (isResetRequestThrottled(cleanEmail)) {
      res.json({
        message:
          'If an account with this email exists, a verification code has been sent.',
      });
      return;
    }

    const user = await userRepository.findByEmail(cleanEmail);
    if (user) {
      const { code, codeHash, expiresAt } = generateResetOtp();
      await userRepository.setPasswordResetOtp(cleanEmail, codeHash, expiresAt);
      await sendPasswordResetOtpEmail(
        user.email,
        user.name,
        code,
        RESET_OTP_TTL_MINUTES
      );
    }

    res.json({
      message:
        'If an account with this email exists, a verification code has been sent.',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Password reset request failed.';
    res.status(500).json({ error: message });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, password } = req.body as { code?: string; password?: string };
    const providedCode = typeof code === 'string' ? code.trim() : '';

    if (!/^\d{6}$/.test(providedCode)) {
      res.status(400).json({
        error: 'Please enter the 6-digit verification code.',
      });
      return;
    }
    if (!isValidResetPassword(typeof password === 'string' ? password : '')) {
      res.status(400).json({
        error: `Password must be at least ${MIN_RESET_PASSWORD_LENGTH} characters.`,
      });
      return;
    }

    const user = await userRepository.findByResetOtpHash(hashResetOtp(providedCode));
    if (
      !user ||
      !isResetOtpMatching(user.resetOtpHash, providedCode)
    ) {
      if (user) {
        const incremented = await userRepository.incrementResetOtpAttempts(user.id);
        if (incremented && (incremented.resetOtpAttempts ?? 0) >= OTP_MAX_ATTEMPTS) {
          await userRepository.updatePasswordAndClearResetOtp(user.id, user.passwordHash);
          res.status(400).json({
            error: 'Too many incorrect attempts. Please request a new verification code.',
          });
          return;
        }
      }
      res.status(400).json({
        error: 'Incorrect verification code. Please try again or request a new one.',
      });
      return;
    }
    if (isResetOtpExpired(user.resetOtpExpires)) {
      res.status(400).json({
        error: 'This verification code has expired. Please request a new one.',
      });
      return;
    }

    const newPasswordHash = hashPassword(password as string);
    const updated = await userRepository.updatePasswordAndClearResetOtp(
      user.id,
      newPasswordHash
    );
    if (!updated) {
      res.status(404).json({ error: 'Account no longer exists.' });
      return;
    }

    res.json({
      message: 'Password has been reset successfully. You can now sign in with your new password.',
      otpTtlMinutes: RESET_OTP_TTL_MINUTES,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Password reset failed.';
    res.status(500).json({ error: message });
  }
};

export const getResetEmailConfigured = (_req: Request, res: Response): void => {
  res.json({ emailConfigured: isEmailConfigured() });
};

export const getCurrentUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const record = await userRepository.findById(authUser.id);
    if (!record) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    res.json({ user: toPublicUser(record) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load account.';
    res.status(500).json({ error: message });
  }
};
