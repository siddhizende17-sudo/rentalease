import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from './models/User.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().transform(value => value.toLowerCase()),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
  password: z.string().min(8).max(72),
  city: z.string().trim().min(2).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email().transform(value => value.toLowerCase()),
  password: z.string().min(1).max(72),
});

export const resetRequestSchema = z.object({
  email: z.string().trim().email().transform(value => value.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(72),
});

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required to issue authentication tokens');
  }
  return jwt.sign(
    { sub: user.id, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' },
  );
}

export async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, data: null, error: 'Please sign in to continue' });
  }

  let claims;
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
    claims = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, data: null, error: 'Your session has expired. Please sign in again' });
  }

  try {
    const user = await User.findById(claims.sub).select('_id email role tokenVersion isActive').lean();
    if (!user || user.isActive === false || (user.tokenVersion || 0) !== claims.tokenVersion) {
      return res.status(401).json({ success: false, data: null, error: 'Your session has expired. Please sign in again' });
    }
    req.user = { sub: user._id.toString(), email: user.email, role: user.role };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, data: null, error: 'You do not have permission to perform this action' });
    }
    return next();
  };
}
