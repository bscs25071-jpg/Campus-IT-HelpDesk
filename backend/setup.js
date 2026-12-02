import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { db } from './db.js';

try {
  if (process.argv[2] === 'admin') {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || !email.includes('@') || password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters, at most 72 bytes).');
    }
    const hash = await bcrypt.hash(password, 12);
    await db.query("INSERT INTO users (name,email,password_hash,role) VALUES ('Helpdesk Admin',$1,$2,'admin')", [email, hash]);
    console.log('Administrator created.');
  } else {
    await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
    console.log('Database tables ready.');
  }
} finally {
  await db.end();
}
