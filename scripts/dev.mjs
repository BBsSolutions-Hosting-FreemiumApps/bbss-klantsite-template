// Lokale preview: bouwt de site en serveert dist/ met dezelfde /api/lead als
// Cloudflare Pages. Zonder N8N_WEBHOOK_URL wordt de lead alleen in de terminal
// getoond (droogtest). Variabelen staan in .dev.vars of .env (niet in Git).

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { loadEnvFile } from 'node:process';
import { Readable } from 'node:stream';

import { build } from '../src/build.mjs';
import { handleLead } from '../functions/api/lead.js';

for (const file of ['.dev.vars', '.env']) {
  try { loadEnvFile(file); break; } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

const { outDir } = await build();
const port = Number(process.env.PORT || 4321);

const dryRunFetch = async (url, options) => {
  console.log('\n[dev] Lead ontvangen (droogtest, niet doorgestuurd: N8N_WEBHOOK_URL ontbreekt):');
  console.log(JSON.parse(options.body));
  return new Response('{"accepted":true}', { status: 202 });
};

async function resolveFile(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  for (const candidate of [safe, join(safe, 'index.html'), `${safe}.html`]) {
    const file = join(outDir, candidate);
    if (!file.startsWith(outDir)) return null;
    try { if ((await stat(file)).isFile()) return file; } catch { /* volgende */ }
  }
  return null;
}

createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ongeldig verzoek.');
  });
}).listen(port, () => console.log(`\nPreview: http://localhost:${port}  (Ctrl+C om te stoppen)`));

async function handle(req, res) {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname === '/api/lead' && req.method === 'POST') {
    const request = new Request(url, { method: 'POST', headers: req.headers, body: Readable.toWeb(req), duplex: 'half' });
    const env = { ...process.env };
    if (!env.N8N_WEBHOOK_URL) env.N8N_WEBHOOK_URL = 'https://droogtest.invalid/webhook';
    const response = await handleLead(request, env, { fetcher: process.env.N8N_WEBHOOK_URL ? fetch : dryRunFetch });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    return res.end(Buffer.from(await response.arrayBuffer()));
  }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
  if (!url.pathname.endsWith('/') && !extname(url.pathname) && (await resolveFile(join(url.pathname, 'index.html')))) {
    res.writeHead(308, { Location: `${url.pathname}/${url.search}` });
    return res.end();
  }
  const file = await resolveFile(url.pathname);
  const target = file || join(outDir, '404.html');
  res.writeHead(file ? 200 : 404, { 'Content-Type': TYPES[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(req.method === 'HEAD' ? undefined : await readFile(target));
}
