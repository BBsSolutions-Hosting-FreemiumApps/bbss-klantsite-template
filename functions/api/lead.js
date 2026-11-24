// Cloudflare Pages Function: POST /api/lead
// Ontvangt het leadformulier (met of zonder JavaScript), filtert spam,
// valideert en stuurt de lead door naar de n8n-webhook. De webhook-URL staat
// alleen in de omgevingsvariabelen van Cloudflare, nooit in de browser.
//
// Omgevingsvariabelen (Cloudflare Pages > Settings > Variables and Secrets):
//   N8N_WEBHOOK_URL     verplicht, productie-URL van de n8n-webhook (https)
//   N8N_WEBHOOK_TOKEN   aanbevolen, waarde van de header X-Lead-Token (Header Auth in n8n)
//   SITE_ID             aanbevolen, klant-ID (= site.id) bij elke lead; standaard de hostnaam
//   LEAD_NOTIFY_EMAIL   optioneel, e-mailadres van de klant dat n8n mailt
//   TURNSTILE_SECRET    optioneel, activeert Cloudflare Turnstile-controle

const LIMITS = {
  name: [2, 100],
  email: [3, 254],
  phone: [0, 40],
  service: [0, 120],
  message: [10, 3000],
  page: [0, 300],
  utm_source: [0, 120],
  utm_medium: [0, 120],
  utm_campaign: [0, 120],
};
const MULTILINE = new Set(['message']);
// Volgvelden die de bezoeker niet ziet: inkorten in plaats van de lead weigeren.
const TRUNCATE = new Set(['page', 'utm_source', 'utm_medium', 'utm_campaign']);
const MIN_FILL_MS = 2500;
export const THANKS_PATH = '/bedankt/';
export const ERROR_PATH = '/formulier-fout/';

export function validateLead(fields) {
  const lead = {};
  const errors = {};
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const raw = typeof fields[key] === 'string' ? fields[key] : '';
    const value = TRUNCATE.has(key) ? raw.trim().slice(0, max) : raw.trim();
    const control = MULTILINE.has(key) ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/;
    if (value.length < min || value.length > max || control.test(value)) {
      errors[key] = { name: 'Vul je naam in.', message: 'Vertel kort waar we je mee kunnen helpen (minimaal 10 tekens).' }[key] || 'Controleer dit veld.';
    } else {
      lead[key] = value;
    }
  }
  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) {
    errors.email = 'Vul een geldig e-mailadres in.';
  }
  if (!errors.phone && lead.phone && !/^\+?[\d\s().-]{6,}$/.test(lead.phone)) {
    errors.phone = 'Vul een geldig telefoonnummer in.';
  }
  if (lead.page && !/^\/[^\s]*$/.test(lead.page)) lead.page = '';
  return { lead, errors };
}

const MAX_BODY_BYTES = 20_000;

// Leest de body met een harde limiet, ook als Content-Length ontbreekt of liegt.
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Body too large'), { status: 413 });
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

async function readFields(request) {
  const type = request.headers.get('content-type') || '';
  const supported = ['application/json', 'application/x-www-form-urlencoded', 'multipart/form-data'].some((t) => type.includes(t));
  if (!supported) throw Object.assign(new Error('Unsupported content type'), { status: 415 });
  const parsed = new Response(await readBody(request), { headers: { 'content-type': type } });
  if (type.includes('application/json')) {
    const body = await parsed.json();
    return body && typeof body === 'object' ? body : {};
  }
  {
    const form = await parsed.formData();
    return Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'));
  }
}

async function verifyTurnstile(secret, token, ip, fetcher) {
  if (!token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const result = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = await result.json().catch(() => ({}));
  return data.success === true;
}

export async function handleLead(request, env = {}, { fetcher = fetch, now = Date.now } = {}) {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const done = (ok, status = ok ? 200 : 400, extra = {}) => {
    const target = ok ? THANKS_PATH : ERROR_PATH;
    if (wantsJson) {
      return new Response(JSON.stringify({ ok, redirect: ok ? THANKS_PATH : undefined, ...extra }), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    return Response.redirect(new URL(target, request.url).toString(), 303);
  };

  if (request.headers.get('sec-fetch-site') === 'cross-site') return done(false, 403);
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) return done(false, 413);

  let fields;
  try { fields = await readFields(request); }
  catch (error) { return done(false, error.status || 400); }

  // Spamval: ingevuld verborgen veld of onmenselijk snel verstuurd.
  // Bots krijgen een gewone "bedankt", zodat ze niet leren wat er misging.
  const ts = Number(fields.ts);
  if ((typeof fields.website === 'string' && fields.website.trim()) || (ts > 0 && now() - ts < MIN_FILL_MS)) {
    return done(true, 200);
  }

  const { lead, errors } = validateLead(fields);
  if (Object.keys(errors).length) return done(false, 422, { errors });

  if (env.TURNSTILE_SECRET) {
    const ip = request.headers.get('cf-connecting-ip');
    const passed = await verifyTurnstile(env.TURNSTILE_SECRET, fields['cf-turnstile-response'], ip, fetcher).catch(() => false);
    if (!passed) return done(false, 403);
  }

  if (!env.N8N_WEBHOOK_URL) return done(false, 503);

  const payload = {
    ...lead,
    // Nooit uit het formulier: anders kan een bezoeker leads onder een andere klant boeken.
    site: env.SITE_ID || new URL(request.url).hostname,
    referrer: (request.headers.get('referer') || '').slice(0, 300),
    notify_email: env.LEAD_NOTIFY_EMAIL || '',
    submitted_at: new Date(now()).toISOString(),
  };
  try {
    const response = await fetcher(env.N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.N8N_WEBHOOK_TOKEN ? { 'X-Lead-Token': env.N8N_WEBHOOK_TOKEN } : {}),
      },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return done(true, 200);
  } catch {
    // Upstream-adres en leadgegevens nooit naar de bezoeker lekken.
  }
  return done(false, 502);
}

export const onRequestPost = ({ request, env }) => handleLead(request, env);
