import express from 'express';
import cookieParser from 'cookie-parser';
import os from 'node:os';
import { db } from './db.js';
import { accounts } from './accounts.js';
import { tickets, admin } from './tickets.js';
import { fail } from './security.js';

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.on('finish', () => console.log(req.method, req.originalUrl.split('?')[0], res.statusCode));
  next();
});
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  req.body ??= {};
  next();
});
app.get('/api/v1/health', async (req, res) => {
  let databaseReachable = true;
  try { await db.query('SELECT 1'); }
  catch { databaseReachable = false; }
  res.json({ data: { hostname: os.hostname(), ip: req.socket.localAddress.replace(/^::ffff:/, ''), databaseReachable } });
});
app.use('/api/v1/auth', accounts);
app.use('/api/v1/tickets', tickets);
app.use('/api/v1/admin', admin);
app.use(() => fail(404, 'Route could not be found.'));
app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error('Request failed', error.code || error.name);
  const message = status >= 500 ? 'Something went wrong on the server.' : error.message;
  res.status(status).json({ error: { code: 'HTTP_' + status, message } });
});
const port = Number(process.env.PORT || 8000);
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Helpdesk API listening on port', port));
