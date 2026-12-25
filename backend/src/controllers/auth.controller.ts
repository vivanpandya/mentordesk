import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import {
  AUTH_COOKIE_NAME,
  authenticateUser,
  buildAuthCookieOptions,
  registerUser,
  updateUserProfile,
} from '../auth/auth.service';
import {
  changeUserPassword,
  requestPasswordReset,
  resetUserPassword,
} from '../auth/passwordReset.service';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '../lib/validators';

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const data = registerSchema.parse(req.body);
    const { token, user } = await registerUser(data);
    res.cookie(AUTH_COOKIE_NAME, token, buildAuthCookieOptions());
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const data = loginSchema.parse(req.body);
    const { token, user } = await authenticateUser(data);
    res.cookie(AUTH_COOKIE_NAME, token, buildAuthCookieOptions());
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const payload = await requestPasswordReset(email, originHeader);
    res.json(payload);
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await resetUserPassword(token, password);
    res.json({
      ok: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    await changeUserPassword(req.user!.id, currentPassword, newPassword);
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
}

export function getCurrentUser(req: Request, res: Response) {
  res.json({ user: req.user });
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const updatedUser = await updateUserProfile(req.user!, data);
    res.json({ user: updatedUser });
  } catch (err) {
    next(err);
  }
}
