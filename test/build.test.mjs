import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { build } from '../src/build.mjs';

const outDir = join(tmpdir(), `klantsite-test-${process.pid}`);
let result;

before(async () => { result = await build({ outDir, quiet: true }); });
after(() => rm(outDir, { recursive: true, force: true }));

test('alle verwachte pagina\'s worden gebouwd', () => {
  const paths = result.pages.map((p) => p.path);
  for (const path of ['/', '/fotos/', '/videos/', '/reviews/', '/blog/', '/contact/', '/bedankt/', '/formulier-fout/', '/privacy/', '/404']) {
    assert.ok(paths.includes(path), `${path} ontbreekt`);
  }
  assert.ok(paths.some((p) => p.startsWith('/blog/') && p !== '/blog/'));
});

test('elke pagina: één h1, geen inline styles, geldige JSON-LD, canonical en skip-link', () => {
  for (const page of result.pages) {
    assert.equal((page.html.match(/<h1[\s>]/g) || []).length, 1, `${page.path}: h1`);
    assert.doesNotMatch(page.html, /\sstyle="/, `${page.path}: inline style`);
    assert.match(page.html, /<link rel="canonical" href="https?:\/\//, `${page.path}: canonical`);
    assert.match(page.html, /<a class="skip-link" href="#main">/, `${page.path}: skip-link`);
    for (const [, block] of page.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(block);
  }
});

test('afbeeldingen hebben width/height en alleen de hero laadt met voorrang', () => {
  for (const page of result.pages) {
    for (const [tag] of page.html.matchAll(/<img\b[^>]*>/g)) {
      assert.match(tag, /width="\d+" height="\d+"/, `${page.path}: ${tag}`);
      assert.match(tag, /alt="/, `${page.path}: alt ontbreekt`);
    }
  }
  const home = result.pages.find((p) => p.path === '/').html;
  assert.equal((home.match(/fetchpriority="high"/g) || []).length, 1);
});

test('home bevat LocalBusiness + FAQPage, het formulier en geen kapotte interne links', () => {
  const home = result.pages.find((p) => p.path === '/').html;
  assert.match(home, /"@type": "LocalBusiness"/);
  assert.match(home, /"@type": "FAQPage"/);
  assert.match(home, /<form class="form" id="formulier" method="post" action="\/api\/lead"/);
  assert.match(home, /name="website"/);
  assert.deepEqual(result.warnings.filter((w) => w.startsWith('Link naar')), []);
});

test('bedank-, fout- en 404-pagina zijn noindex en staan niet in de sitemap', async () => {
  const sitemap = await readFile(join(outDir, 'sitemap.xml'), 'utf8');
  for (const path of ['/bedankt/', '/formulier-fout/', '/404']) {
    const page = result.pages.find((p) => p.path === path);
    assert.match(page.html, /<meta name="robots" content="noindex/);
    assert.doesNotMatch(sitemap, new RegExp(`${path}<`));
  }
  assert.match(sitemap, /\/blog\/eerste-artikel\//);
});

test('CSS bevat gegenereerde tokens; _headers, robots en feed bestaan', async () => {
  const css = await readFile(join(outDir, 'css/style.css'), 'utf8');
  assert.match(css, /--color-on-primary: #[0-9a-f]{6};/);
  assert.match(await readFile(join(outDir, '_headers'), 'utf8'), /pages\.dev/);
  assert.match(await readFile(join(outDir, 'robots.txt'), 'utf8'), /Sitemap:/);
  assert.match(await readFile(join(outDir, 'blog/feed.xml'), 'utf8'), /<rss/);
});
