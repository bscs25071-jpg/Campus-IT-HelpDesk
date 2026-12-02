import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { cookie, fail, signedIn, startSession } from './security.js';

export const accounts = Router();
function emailValue(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.');
  return email;
}
function checkPassword(value) {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value) > 72) {
    fail(400, 'Use at least 8 characters and at most 72 bytes for your password.');
  }
}
accounts.post('/register', async (req, res) => {
  const { name, password } = req.body;
  const email = emailValue(req.body.email);
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) fail(400, 'Enter a name of up to 80 characters.');
  checkPassword(password);
  const hash = await bcrypt.hash(password, 12);
  const result = await db.query(
    'INSERT INTO users (name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id,name,email,role',
    [name.trim(), email, hash]
  );
  if (!result.rowCount) fail(400, 'This email already has an account.');
  res.status(201).json({ data: result.rows[0] });
});
accounts.post('/login', async (req, res) => {
  const email = emailValue(req.body.email);
  const { password } = req.body;
  if (typeof password !== 'string' || !password) fail(400, 'Enter your password.');
  const result = await db.query('SELECT id,name,email,role,password_hash FROM users WHERE email=$1', [email]);
  const record = result.rows[0];
  if (!record || Buffer.byteLength(password) > 72 || !await bcrypt.compare(password, record.password_hash)) fail(401, 'Email or password is incorrect.');
  const { password_hash, ...user } = record;
  startSession(res, user);
  res.json({ data: user });
});
accounts.use(signedIn);
accounts.get('/me', async (req, res) => {
  const result = await db.query('SELECT id,name,email,role FROM users WHERE id=$1', [req.user.id]);
  if (!result.rowCount) fail(401, 'Please sign in again.');
  res.json({ data: result.rows[0] });
});
accounts.patch('/password', async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  checkPassword(newPassword);
  const result = await db.query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
  const hash = result.rows[0]?.password_hash;
  if (!hash || typeof currentPassword !== 'string' || Buffer.byteLength(currentPassword) > 72 || !await bcrypt.compare(currentPassword, hash)) {
    fail(400, 'The current password is incorrect.');
  }
  const updated = await db.query('UPDATE users SET password_hash=$1 WHERE id=$2 AND password_hash=$3',
    [await bcrypt.hash(newPassword, 12), req.user.id, hash]);
  if (!updated.rowCount) fail(400, 'Password changed since you opened this form.');
  res.json({ data: { changed: true } });
});
accounts.post('/logout', (req, res) => {
  res.clearCookie('session', cookie);
  res.json({ data: { signedOut: true } });
});
