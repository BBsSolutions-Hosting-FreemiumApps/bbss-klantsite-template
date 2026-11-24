// Genereert het :root-blok met design tokens uit brand in site.config.json.
// Tekst-op-kleur (on-*), donkere varianten en randen worden berekend, zodat
// elke klantkleur leesbaar blijft (WCAG AA, 4.5:1 voor tekst).

import { contrast, darken, mix, readableOn } from './color.mjs';

function readableLink(color, background, text) {
  let link = color;
  for (let i = 0; i < 10 && contrast(link, background) < 4.5; i++) link = darken(link, 0.12);
  return contrast(link, background) >= 4.5 ? link : text;
}

export function designTokens(brand) {
  const c = brand.colors;
  const text = c.text;
  const bg = c.background;
  const primaryDark = c.primaryDark || darken(c.primary, 0.18);
  const accentDark = c.accentDark || darken(c.accent, 0.12);
  const footer = c.footer || mix(text, '#000000', 0.15);
  const tokens = {
    'color-primary': c.primary,
    'color-primary-dark': primaryDark,
    'color-on-primary': readableOn(c.primary, text),
    'color-accent': c.accent,
    'color-accent-dark': accentDark,
    'color-on-accent': readableOn(c.accent, text),
    'color-on-accent-dark': readableOn(accentDark, text),
    'color-bg': bg,
    'color-bg-alt': c.backgroundAlt,
    'color-surface': c.surface || bg,
    'color-text': text,
    'color-text-muted': c.textMuted,
    'color-link': readableLink(c.primary, bg, text),
    'color-focus': c.focus || readableLink(c.primary, bg, text),
    'color-border': c.border || mix(bg, text, 0.15),
    'color-border-strong': c.borderStrong || mix(bg, text, 0.55),
    'color-success': c.success || '#1e7a46',
    'color-error': c.error || '#b42318',
    'color-star': c.star || '#b7791f',
    'color-footer': footer,
    'color-on-footer': readableOn(footer, text),
    'font-family': brand.font?.family,
    radius: brand.radius,
  };
  const lines = Object.entries(tokens).filter(([, v]) => v).map(([k, v]) => `  --${k}: ${v};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function fontFaces(font, publicFiles) {
  return (font?.files ?? []).map((file, i) => `@font-face {
  font-family: ${JSON.stringify(font.name || 'Merkfont')};
  src: url("${publicFiles[i]}") format("woff2");
  font-weight: ${file.weight || '400'};
  font-style: ${file.style || 'normal'};
  font-display: swap;
}`).join('\n');
}

// Waarschuwingen voor kleurcombinaties onder WCAG AA.
export function contrastWarnings(brand) {
  const c = brand.colors;
  const surface = c.surface || c.background;
  const checks = [
    ['brand.colors.text op surface', c.text, surface, 4.5],
    ['brand.colors.textMuted op surface', c.textMuted, surface, 4.5],
    ['brand.colors.text op background', c.text, c.background, 4.5],
    ['brand.colors.textMuted op background', c.textMuted, c.background, 4.5],
    ['brand.colors.textMuted op backgroundAlt', c.textMuted, c.backgroundAlt, 4.5],
    ['knoptekst op brand.colors.primary', readableOn(c.primary, c.text), c.primary, 4.5],
    ['knoptekst op brand.colors.accent', readableOn(c.accent, c.text), c.accent, 4.5],
  ];
  return checks
    .filter(([, fg, bgc, min]) => contrast(fg, bgc) < min)
    .map(([label, fg, bgc, min]) => `Contrast ${label} is ${contrast(fg, bgc).toFixed(2)}:1 (minimaal ${min}:1).`);
}
