import express from 'express';
import { registerUser, loginUser, getCurrentUser, authMiddleware } from '../utils/auth.js';

const router = express.Router();

router.post('/register', (req, res) => {
  console.log('[AUTH] Register attempt:', req.body.username);
  const { username, password } = req.body;
  if (!username || !password) {
    console.log('[AUTH] Register failed: missing username/password');
    return res.status(400).json({ error: 'Username and password required' });
  }

  const result = registerUser(username, password);
  if (!result) {
    console.log('[AUTH] Register failed: username exists');
    return res.status(400).json({ error: 'Username already exists' });
  }

  console.log('[AUTH] Register successful for:', username);
  res.json({ user: result.user, token: result.token });
});

router.post('/login', (req, res) => {
  console.log('[AUTH] Login attempt:', req.body.username);
  const { username, password } = req.body;
  if (!username || !password) {
    console.log('[AUTH] Login failed: missing username/password');
    return res.status(400).json({ error: 'Username and password required' });
  }

  const result = loginUser(username, password);
  if (!result) {
    console.log('[AUTH] Login failed: invalid credentials');
    return res.status(400).json({ error: 'Invalid credentials' });
  }

  console.log('[AUTH] Login successful for:', username);
  res.json({ user: result.user, token: result.token });
});

router.get('/me', authMiddleware, (req, res) => {
  console.log('[AUTH] /me request for user:', req.user.username);
  res.json({ user: req.user });
});

export default router;
