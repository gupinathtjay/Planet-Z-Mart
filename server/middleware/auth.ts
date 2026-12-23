import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { db } from '../database/db';
import type { UserRole } from '../../src/types/store';

function getJwtSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  const dataDir = path.resolve(process.cwd(), 'data');
  const secretPath = path.join(dataDir, '.jwt_secret');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf-8').trim();
    if (existing.length >= 32) return existing;
  }
  const created = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, created, { encoding: 'utf-8', mode: 0o600 });
  return created;
}

const JWT_SECRET = getJwtSecret();

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    role: UserRole;
    email: string;
    name: string;
  };
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d' });
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;
    const user = db.read().users.find((u) => u.id === decoded.userId);
    if (user && user.isActive) {
      req.authUser = {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
      };
    }
  } catch {
    // Ignore invalid token on optional routes
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;
    const user = db.read().users.find((u) => u.id === decoded.userId);
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }
    req.authUser = {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in a minute.' },
});

export const orderRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many order requests. Please wait a moment.' },
});

export const publicWriteRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many submissions. Please wait a minute and try again.' },
});
