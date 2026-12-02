import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL first.');
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
db.on('error', error => console.error('Idle database connection closed', error.code));
