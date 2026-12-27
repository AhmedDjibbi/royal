import jwt from 'jsonwebtoken';
import { createGuestUser, findAdminByEmail, findGuestByUsername, findUserById } from '../models/User.js';
import { isUniqueError } from '../config/db.js';

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  return secret || 'local-development-secret-change-before-deploy-please';
};

export const createAccessToken = (user) => jwt.sign(
  {
    sub: user.id,
    role: user.role,
    ...(user.role === 'guest'
      ? { name: user.name, username: user.username, roomNumber: user.roomNumber }
      : { email: user.email })
  },
  getSecret(),
  { expiresIn: '12h', issuer: 'royal-thalassa-monastir-api', audience: 'royal-thalassa-monastir-client' }
);

export const requireAuth = async (req, res, next) => {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });

    const payload = jwt.verify(token, getSecret(), {
      issuer: 'royal-thalassa-monastir-api',
      audience: 'royal-thalassa-monastir-client'
    });
    let user = await findUserById(payload.sub);

    // Vercel's local SQLite file is per warm instance. Re-create a signed-in
    // guest from signed token claims when a request lands on another instance.
    if (!user && payload.role === 'guest' && payload.username) {
      user = await findGuestByUsername(payload.username);
      if (!user && payload.name && Number.isInteger(Number(payload.roomNumber))) {
        try {
          user = await createGuestUser({
            name: payload.name,
            username: payload.username,
            roomNumber: Number(payload.roomNumber)
          });
        } catch (error) {
          if (!isUniqueError(error)) throw error;
          user = await findGuestByUsername(payload.username);
        }
      }
    }
    if (!user && payload.role === 'admin' && payload.email) {
      const admin = await findAdminByEmail(payload.email);
      if (admin?.role === 'admin') user = admin;
    }
    if (!user) return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
    }
    return next(error);
  }
};

export const optionalAuth = async (req, res, next) => {
  if (!req.get('authorization')) return next();
  return requireAuth(req, res, next);
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access is required.' });
  }
  return next();
};
