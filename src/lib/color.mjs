// Kleurhulp voor de design tokens: contrast volgens WCAG 2.x.

export function parseHex(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`Ongeldige kleur "${hex}": gebruik #rrggbb.`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

export function toHex(rgb) {
  return '#' + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('');
}

function luminance(hex) {
  const [r, g, b] = parseHex(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// Kies wit of de donkere tekstkleur, afhankelijk van wat het meeste contrast geeft.
export function readableOn(background, dark = '#1d2733', light = '#ffffff') {
  return contrast(background, light) >= contrast(background, dark) ? light : dark;
}

export function mix(hex, other, amount) {
  const a = parseHex(hex);
  const b = parseHex(other);
  return toHex(a.map((c, i) => c + (b[i] - c) * amount));
}

export function darken(hex, amount = 0.18) {
  return mix(hex, '#000000', amount);
}
