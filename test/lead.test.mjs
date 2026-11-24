import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ERROR_PATH, handleLead, THANKS_PATH, validateLead } from '../functions/api/lead.js';

const valid = { name: 'Test Persoon', email: 'test@example.com', phone: '06 12345678', message: 'Ik wil graag een offerte.', site: 'demo', page: '/contact/' };

function request(fields, { json = false, headers = {} } = {}) {
  return new Request('https://klant.nl/api/lead', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...(json ? { accept: 'application/json' } : {}), ...headers },
    body: new URLSearchParams(fields),
  });
}

function upstream(status = 202) {
  const calls = [];
  const fetcher = async (url, options) => { calls.push({ url, options }); return new Response('{}', { status }); };
  return { calls, fetcher };
}

const env = { N8N_WEBHOOK_URL: 'https://n8n.example.com/webhook/x', N8N_WEBHOOK_TOKEN: 'geheim', LEAD_NOTIFY_EMAIL: 'klant@example.com' };

test('geldige lead zonder JavaScript: doorsturen naar n8n en 303 naar de bedankpagina', async () => {
  const { calls, fetcher } = upstream();
  const res = await handleLead(request(valid), env, { fetcher });
  assert.equal(res.status, 303);
  assert.equal(new URL(res.headers.get('location')).pathname, THANKS_PATH);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers['X-Lead-Token'], 'geheim');
  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.email, 'test@example.com');
  assert.equal(payload.site, 'klant.nl');
  assert.equal(payload.notify_email, 'klant@example.com');
});

test('met JavaScript: JSON-antwoord met redirect', async () => {
  const res = await handleLead(request(valid, { json: true }), env, upstream());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, redirect: THANKS_PATH });
});

test('site komt uit SITE_ID of de hostnaam, nooit uit het formulier', async () => {
  const { calls, fetcher } = upstream();
  await handleLead(request({ ...valid, site: 'vervalst' }), { ...env, SITE_ID: 'echt' }, { fetcher });
  assert.equal(JSON.parse(calls[0].options.body).site, 'echt');
  await handleLead(request({ ...valid, site: 'vervalst' }), env, { fetcher });
  assert.equal(JSON.parse(calls[1].options.body).site, 'klant.nl');
});

test('honeypot of te snel verstuurd: stil "bedankt", niets doorgestuurd', async () => {
  for (const extra of [{ website: 'https://spam.example' }, { ts: String(Date.now() - 500) }]) {
    const { calls, fetcher } = upstream();
    const res = await handleLead(request({ ...valid, ...extra }), env, { fetcher });
    assert.equal(new URL(res.headers.get('location')).pathname, THANKS_PATH);
    assert.equal(calls.length, 0);
  }
});

test('ongeldige invoer: 422 met veldfouten, niets doorgestuurd', async () => {
  const { calls, fetcher } = upstream();
  const res = await handleLead(request({ ...valid, email: 'geen-adres' }, { json: true }), env, { fetcher });
  assert.equal(res.status, 422);
  assert.ok((await res.json()).errors.email);
  assert.equal(calls.length, 0);
});

test('n8n faalt of ontbreekt: naar de foutpagina met alternatieven', async () => {
  let res = await handleLead(request(valid), env, upstream(500));
  assert.equal(new URL(res.headers.get('location')).pathname, ERROR_PATH);
  res = await handleLead(request(valid, { json: true }), {}, upstream());
  assert.equal(res.status, 503);
});

test('cross-site POST wordt geweigerd', async () => {
  const res = await handleLead(request(valid, { json: true, headers: { 'sec-fetch-site': 'cross-site' } }), env, upstream());
  assert.equal(res.status, 403);
});

test('te grote body zonder Content-Length wordt geweigerd', async () => {
  const body = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(`name=${'x'.repeat(30_000)}`)); c.close(); } });
  const req = new Request('https://klant.nl/api/lead', { method: 'POST', duplex: 'half', body,
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' } });
  const { calls, fetcher } = upstream();
  const res = await handleLead(req, env, { fetcher });
  assert.equal(res.status, 413);
  assert.equal(calls.length, 0);
});

test('Turnstile: zonder geldig token geen doorsturen', async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    return new Response(JSON.stringify({ success: false }), { status: 200 });
  };
  const res = await handleLead(request({ ...valid, 'cf-turnstile-response': 'x' }, { json: true }), { ...env, TURNSTILE_SECRET: 's' }, { fetcher });
  assert.equal(res.status, 403);
  assert.equal(calls.length, 1);
});

test('validateLead: lengtes, telefoon en paginapad', () => {
  assert.ok(validateLead({ ...valid, name: 'A' }).errors.name);
  assert.ok(validateLead({ ...valid, phone: 'bel me' }).errors.phone);
  assert.equal(validateLead({ ...valid, page: 'https://elders.nl' }).lead.page, '');
  assert.ok(validateLead({ ...valid, message: 'kort' }).errors.message);
  assert.ok(validateLead({ ...valid, message: undefined }).errors.message);
  const long = validateLead({ ...valid, utm_campaign: 'c'.repeat(400) });
  assert.deepEqual(long.errors, {});
  assert.equal(long.lead.utm_campaign.length, 120);
  assert.deepEqual(validateLead(valid).errors, {});
});
