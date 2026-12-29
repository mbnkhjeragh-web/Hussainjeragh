// Puts the site online from a place where `npx wrangler deploy` cannot upload the pages, such as a Claude cloud session: its proxy
// replaces the authorization header, and Cloudflare's page upload needs its own. So the pages are packed into the Worker, and the
// large tracker files (public/mp) go to an R2 bucket of their own.
// Anywhere else use `npx wrangler deploy`: visits to the pages are then free and do not count as Worker requests.
//   WRANGLER="npx wrangler" node publish.mjs
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
const DIR = import.meta.dirname, W = process.env.WRANGLER || 'npx wrangler', BUCKET = 'factive-form-check-files', BIG = 100 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const run = c => execSync(W + ' ' + c, { cwd: DIR, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'inherit'] });
const pages = {}, big = [];
for (const f of readdirSync(join(DIR, 'public'), { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== '_headers')) {
  const full = join(f.parentPath, f.name), data = readFileSync(full), path = full.slice(join(DIR, 'public').length), type = TYPES[extname(path)] || 'application/octet-stream';
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 20), page = pages[path] = { type, hash };
  if (data.length > BIG) big.push({ full, hash, path }); else if (type.startsWith('text/')) page.text = data.toString('utf8'); else page.base64 = data.toString('base64');
}
const main = join(DIR, 'src/.pages.js'), conf = join(DIR, '.publish.toml');
try {
  if (!process.env.PAGES_ONLY) {
    if (!run('r2 bucket list').includes(BUCKET)) run('r2 bucket create ' + BUCKET);
    for (const f of big) { run(`r2 object put ${BUCKET}/${f.hash} --file "${f.full}" --remote`); console.log('stored', f.path); }
  }
  writeFileSync(main, 'globalThis.PAGES = ' + JSON.stringify(pages) + ';\nexport { default } from "./worker.js";\n');
  let toml = readFileSync(join(DIR, 'wrangler.toml'), 'utf8').replace(/\[assets\]\n(.+\n)+/, '').replace('src/worker.js', 'src/.pages.js');
  if (process.env.PAGES_ONLY) toml = toml.replace(/\[\[r2_buckets\]\]\n(.+\n)+/, ''); else toml += `\n[[r2_buckets]]\nbinding = "FILES"\nbucket_name = "${BUCKET}"\n`;
  writeFileSync(conf, toml);
  console.log(run(`deploy -c ${conf}` + (process.argv.includes('--dry-run') ? ' --dry-run' : '')));
} finally { rmSync(main, { force: true }); rmSync(conf, { force: true }); }
