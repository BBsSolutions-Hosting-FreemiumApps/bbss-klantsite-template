// Go-live-controle per klant: faalt zolang er [placeholders], ontbrekende
// alt-teksten of andere waarschuwingen zijn. Draai vóór elke livegang.

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from '../src/build.mjs';

const { pages, warnings, placeholders, config, outDir } = await build({ quiet: true });
const problems = [];

for (const p of placeholders) problems.push(`[placeholder] in site.config.json → ${p.path}: ${p.value}`);

const contentDirs = [config.blog.folder, 'content/pages'];
for (const dir of contentDirs) {
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.md')); } catch { continue; }
  for (const file of files) {
    const text = await readFile(join(dir, file), 'utf8');
    if (/\[[^\]]+\](?!\()/.test(text.replace(/!?\[[^\]]*\]\([^)]*\)/g, ''))) problems.push(`[placeholder] in ${dir}/${file}`);
  }
}

for (const p of pages) {
  const h1 = (p.html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) problems.push(`${p.path}: ${h1} h1-koppen (precies één verwacht).`);
  if (/\sstyle="/.test(p.html)) problems.push(`${p.path}: inline style gevonden.`);
  for (const [, block] of p.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(block); } catch { problems.push(`${p.path}: ongeldige JSON-LD.`); }
  }
}

if (config.site.url.includes('pages.dev')) problems.push('site.url wijst naar een *.pages.dev-adres; gebruik het klantdomein.');
if (config.seo.noindex) problems.push('seo.noindex staat aan: de site wordt niet geïndexeerd.');
problems.push(...warnings);

if (problems.length) {
  console.error(`Go-live-controle: ${problems.length} punt(en) open (${outDir}):\n`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error('\nZie de go-live-checklist in README.md.');
  process.exit(1);
}
console.log(`Go-live-controle geslaagd: ${pages.length} pagina's zonder open punten.`);
