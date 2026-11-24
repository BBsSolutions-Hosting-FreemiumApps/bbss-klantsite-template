// Laadt site.config.json, vult standaardwaarden aan en controleert de basis.
// Alles wat per klant verschilt hoort in site.config.json, niet in de code.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseHex } from './color.mjs';

export const DEFAULTS = {
  site: { lang: 'nl', locale: 'nl_NL' },
  business: {
    type: 'LocalBusiness',
    address: { country: 'NL' },
    areaServed: [],
    openingHours: [],
    social: {},
  },
  brand: {
    logo: '',
    favicon: '',
    colors: {
      primary: '#1f5f8b',
      accent: '#f2a541',
      background: '#ffffff',
      backgroundAlt: '#f5f7f9',
      surface: '#ffffff',
      text: '#1d2733',
      textMuted: '#5b6875',
    },
    radius: '12px',
    font: { family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', files: [] },
  },
  seo: { ogImage: '', noindex: false },
  navigation: [],
  cta: { label: 'Neem contact op', href: '/contact/' },
  stickyCta: { enabled: true, label: 'Offerte aanvragen', href: '/contact/', showPhone: true },
  notice: '',
  home: {
    sections: ['hero', 'trust', 'services', 'gallery', 'reviews', 'about', 'videos', 'blog', 'faq', 'contact'],
    hero: { usps: [] },
    trust: [],
    services: { title: 'Diensten', items: [] },
    about: { text: [] },
  },
  gallery: { title: "Foto's", folder: 'media/galerij', homeLimit: 6, items: {} },
  videos: { title: "Video's", homeLimit: 2, items: [] },
  reviews: { title: 'Wat klanten zeggen', homeLimit: 3, googleFile: 'content/google-reviews.json', items: [] },
  faq: { title: 'Veelgestelde vragen', items: [] },
  blog: { title: 'Blog', homeLimit: 3, folder: 'content/blog' },
  contact: {
    title: 'Contact',
    benefits: [],
    form: {
      endpoint: '/api/lead',
      submitLabel: 'Verstuur aanvraag',
      phone: 'optional',
      service: true,
      messageLabel: 'Waar kunnen we je mee helpen?',
      privacyText: 'We gebruiken je gegevens alleen om je aanvraag te beantwoorden.',
      turnstileSiteKey: '',
    },
    thanks: { title: 'Bedankt voor je aanvraag', text: '', nextSteps: [] },
    error: { title: 'Je aanvraag is niet verstuurd', text: '' },
  },
  privacy: { sections: [] },
  redirects: [],
};

function isObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

export function merge(base, override) {
  if (!isObject(base) || !isObject(override)) return override === undefined ? base : override;
  const out = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (key.startsWith('$')) continue;
    out[key] = isObject(value) && isObject(base[key]) ? merge(base[key], value) : value;
  }
  return out;
}

// Verzamelt alle tekstwaarden met een [placeholder] (voor de go-live-controle).
export function findPlaceholders(value, path = '') {
  if (typeof value === 'string') return /\[[^\]]+\]/.test(value) ? [{ path, value }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findPlaceholders(v, `${path}[${i}]`));
  if (isObject(value)) {
    return Object.entries(value).flatMap(([k, v]) => (k.startsWith('$') ? [] : findPlaceholders(v, path ? `${path}.${k}` : k)));
  }
  return [];
}

export function validateConfig(config) {
  const errors = [];
  const need = (value, path) => { if (!value || (typeof value === 'string' && !value.trim())) errors.push(`${path} is verplicht.`); };
  need(config.site?.id, 'site.id');
  need(config.site?.url, 'site.url');
  need(config.business?.name, 'business.name');
  need(config.business?.email, 'business.email');
  if (config.site?.url && !/^https?:\/\//.test(config.site.url)) errors.push('site.url moet met https:// beginnen.');
  if (config.site?.url?.endsWith('/')) errors.push('site.url zonder slash aan het eind, bijvoorbeeld https://klant.nl.');
  for (const [name, value] of Object.entries(config.brand?.colors ?? {})) {
    if (!value) continue;
    try { parseHex(value); } catch { errors.push(`brand.colors.${name}: "${value}" is geen #rrggbb-kleur.`); }
  }
  for (const section of config.home?.sections ?? []) {
    if (!SECTIONS.includes(section)) errors.push(`home.sections: onbekende sectie "${section}". Kies uit: ${SECTIONS.join(', ')}.`);
  }
  if (config.home?.sections?.[0] !== 'hero') errors.push('home.sections moet met "hero" beginnen: de hero bevat de enige h1 van de homepage.');
  for (const [i, video] of (config.videos?.items ?? []).entries()) {
    if (!['youtube', 'vimeo', 'file'].includes(video.type)) errors.push(`videos.items[${i}].type moet youtube, vimeo of file zijn.`);
  }
  if (!['required', 'optional', 'off'].includes(config.contact?.form?.phone)) {
    errors.push('contact.form.phone moet required, optional of off zijn.');
  }
  return errors;
}

export const SECTIONS = ['hero', 'trust', 'services', 'gallery', 'reviews', 'about', 'videos', 'blog', 'faq', 'cta', 'contact'];

export async function loadConfig(root, file = 'site.config.json') {
  const text = await readFile(join(root, file), 'utf8');
  let parsed;
  try { parsed = JSON.parse(text); }
  catch (error) { throw new Error(`${file} is geen geldige JSON: ${error.message}`); }
  const config = merge(DEFAULTS, parsed);
  const errors = validateConfig(config);
  if (errors.length) throw new Error(`${file} bevat fouten:\n- ${errors.join('\n- ')}`);
  return config;
}
