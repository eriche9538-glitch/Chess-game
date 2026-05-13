// Authentication utilities - simple session-based for local development
import { db } from './database.js';

const sessions = new Map();

export function createSession(userId) {
  const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  sessions.set(token, {
    userId,
    createdAt: new Date()
  });
  return token;
}

export function verifySession(token) {
  return sessions.get(token);
}

export function destroySession(token) {
  sessions.delete(token);
}

export function registerUser(username, password) {
  const user = db.createUser(username, password);
  if (user) {
    const token = createSession(user.id);
    return { user, token };
  }
  return null;
}

export function loginUser(username, password) {
  const user = db.getUser(username);
  if (user && user.password === password) {
    const token = createSession(user.id);
    return { user, token };
  }
  return null;
}

export function getCurrentUser(token) {
  const session = verifySession(token);
  if (session) {
    return db.getUserById(session.userId);
  }
  return null;
}

export function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const user = getCurrentUser(token);
  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.user = user;
  next();
}
