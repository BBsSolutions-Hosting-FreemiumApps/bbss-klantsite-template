import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, readableOn } from '../src/lib/color.mjs';
import { findPlaceholders, merge, validateConfig, DEFAULTS } from '../src/lib/config.mjs';
import { html, raw, toString } from '../src/lib/html.mjs';
import { formatHours } from '../src/render/layout.mjs';
import { parseFrontmatter, renderMarkdown } from '../src/lib/markdown.mjs';
import { contrastWarnings, designTokens } from '../src/lib/tokens.mjs';

test('html`` escapet invoer, raw() niet', () => {
  assert.equal(toString(html`<p>${'<script>'}</p>`), '<p>&lt;script&gt;</p>');
  assert.equal(toString(html`<p>${raw('<b>x</b>')}</p>`), '<p><b>x</b></p>');
});

test('contrast en leesbare tekstkleur', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(readableOn('#1f5f8b'), '#ffffff');
  assert.equal(readableOn('#f2a541'), '#1d2733');
});

test('tokens: linkkleur haalt altijd 4.5:1 op de achtergrond', () => {
  const brand = merge(DEFAULTS.brand, { colors: { primary: '#7fd3ff' } });
  const link = /--color-link: (#[0-9a-f]{6})/.exec(designTokens(brand))[1];
  assert.ok(contrast(link, '#ffffff') >= 4.5);
});

test('config: merge, placeholders en validatie', () => {
  const config = merge(DEFAULTS, { site: { id: 'x', url: 'https://x.nl' }, business: { name: '[Naam]', email: 'a@b.nl' } });
  assert.equal(config.site.lang, 'nl');
  assert.deepEqual(findPlaceholders(config).map((p) => p.path), ['business.name']);
  assert.deepEqual(validateConfig(config), []);
  assert.ok(validateConfig({ ...config, home: { sections: ['onbekend'] } }).some((e) => e.includes('onbekend')));
  assert.ok(validateConfig({ ...config, home: { ...config.home, sections: ['services', 'contact'] } }).some((e) => e.includes('hero')));
});

test('frontmatter en markdown', () => {
  const { data, body } = parseFrontmatter('---\ntitle: "Hallo"\ndate: 2026-01-02\ntags: [a, b]\ndraft: false\n---\n# Kop\n\nTekst');
  assert.equal(data.title, 'Hallo');
  assert.deepEqual(data.tags, ['a', 'b']);
  assert.equal(data.draft, false);
  assert.match(renderMarkdown(body), /<h2>Kop<\/h2>/);
});

test('openingstijden: alleen aaneengesloten dagen worden een bereik', () => {
  assert.equal(formatHours({ days: ['Mo', 'Tu', 'We', 'Th', 'Fr'], opens: '09:00', closes: '17:00' }), 'ma–vr 09:00–17:00');
  assert.equal(formatHours({ days: ['Mo', 'We', 'Fr'], opens: '09:00', closes: '17:00' }), 'ma, wo, vr 09:00–17:00');
});

test('contrast: donkere surface met donkere tekst geeft een waarschuwing', () => {
  assert.deepEqual(contrastWarnings(DEFAULTS.brand), []);
  const brand = merge(DEFAULTS.brand, { colors: { surface: '#1d2733' } });
  assert.ok(contrastWarnings(brand).some((w) => w.includes('surface')));
});
