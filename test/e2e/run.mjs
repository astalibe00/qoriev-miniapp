// npm run test:e2e — starts the test server on an in-memory database and runs the end-to-end checks.
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const dir = path.dirname(fileURLToPath(import.meta.url));
const port = String(3900 + Math.floor(Math.random() * 90));
const env = { ...process.env, PORT: port };
const server = spawn(process.execPath, ['--import', pathToFileURL(path.join(dir, 'register.mjs')).href, path.join(dir, 'server.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('server did not start')), 20000);
  server.stdout.on('data', (d) => { if (String(d).includes('listening')) { clearTimeout(t); res(); } });
  server.on('exit', (c) => rej(new Error('server exited ' + c)));
});
const test = spawn(process.execPath, [path.join(dir, 'e2e.mjs')], { env, stdio: 'inherit' });
const code = await new Promise((res) => test.on('exit', res));
server.kill();
process.exit(code);
