// Laptop launcher. The VM uses backend/server.js with its own PostgreSQL service.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';

const root = fileURLToPath(new URL('../', import.meta.url));
const state = resolve(root, 'local/.local');
const settings = resolve(state, '.env');
const data = resolve(state, 'database');
mkdirSync(state, { recursive: true });
if (!existsSync(settings)) {
  const secret = () => randomBytes(32).toString('hex');
  writeFileSync(settings, [
    'DATABASE_URL=postgresql://postgres:' + secret() + '@127.0.0.1:55432/postgres',
    'JWT_SECRET=' + secret(), 'ENCRYPTION_KEY=' + secret(), 'HOST=127.0.0.1', 'PORT=8000'
  ].join('\n'), { flag: 'wx', mode: 0o600 });
}
process.loadEnvFile(settings);
const database = new EmbeddedPostgres({
  databaseDir: data, user: 'postgres', password: new URL(process.env.DATABASE_URL).password,
  port: 55432, persistent: true, authMethod: 'scram-sha-256',
  postgresFlags: ['-h', '127.0.0.1'], initdbFlags: ['--locale=C'],
  onLog: () => {}
});
const children = [];
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await database.stop();
  process.exit(code);
}
function launch(folder, args) {
  const child = spawn(process.execPath, args, { cwd: resolve(root, folder), stdio: 'inherit' });
  children.push(child);
  child.on('exit', code => stop(code ?? 1));
}
try {
  if (!existsSync(resolve(data, 'PG_VERSION'))) await database.initialise();
  await database.start();
  const setup = spawnSync(process.execPath, ['setup.js'], { cwd: resolve(root, 'backend'), stdio: 'inherit' });
  if (setup.status !== 0) throw new Error('Database setup failed.');
  launch('backend', ['server.js']);
  launch('frontend', ['node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort']);
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
} catch (error) {
  console.error(error.message);
  await stop(1);
}
