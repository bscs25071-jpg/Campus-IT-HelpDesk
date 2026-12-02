import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET || '';
if (secret.length < 32 || !/^[a-f0-9]{64}$/i.test(process.env.ENCRYPTION_KEY || '')) {
  throw new Error('Set a strong JWT_SECRET and a 64-digit hexadecimal ENCRYPTION_KEY.');
}
const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
export const cookie = { secure: true, httpOnly: true, sameSite: 'strict', path: '/' };

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user.id), role: user.role }, secret, { expiresIn: '15m' });
  res.cookie('session', token, { ...cookie, maxAge: 15 * 60 * 1000 });
}
export function signedIn(req, res, next) {
  try {
    const claims = jwt.verify(req.cookies.session, secret, { algorithms: ['HS256'] });
    req.user = { id: Number(claims.sub), role: claims.role };
    next();
  } catch {
    fail(401, 'Please sign in to continue.');
  }
}
export function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') fail(403, 'Administrator access is required.');
  next();
}
export function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
// Each description gets a fresh nonce, including when a student edits the text.
export function encrypt(text) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [nonce, cipher.getAuthTag(), encrypted].map(part => part.toString('base64')).join('.');
}
export function decrypt(value) {
  const [nonce, tag, ciphertext] = value.split('.').map(part => Buffer.from(part, 'base64'));
  const cipher = createDecipheriv('aes-256-gcm', key, nonce);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(ciphertext), cipher.final()]).toString('utf8');
}
