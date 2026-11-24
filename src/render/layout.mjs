// Paginaskelet: head, header, footer en sticky CTA. Header en footer zijn op
// elke pagina identiek (op aria-current na), want ze komen uit deze ene functie.

import { html } from '../lib/html.mjs';
import { telHref, whatsappHref } from '../lib/text.mjs';
import { icon } from './icons.mjs';
import { head } from './seo.mjs';

const DAY_NL = { Mo: 'ma', Tu: 'di', We: 'wo', Th: 'do', Fr: 'vr', Sa: 'za', Su: 'zo' };

const DAY_ORDER = Object.keys(DAY_NL);

export function formatHours(h) {
  const index = h.days.map((d) => DAY_ORDER.indexOf(d));
  const consecutive = index.every((n, i) => i === 0 || n === index[i - 1] + 1);
  const days = h.days.length > 2 && consecutive ? `${DAY_NL[h.days[0]]}–${DAY_NL[h.days.at(-1)]}` : h.days.map((d) => DAY_NL[d]).join(', ');
  return `${days} ${h.opens}–${h.closes}`;
}

function isCurrent(href, path) {
  const target = href.split('#')[0] || '/';
  if (href.includes('#')) return false;
  return target === path || (target !== '/' && path.startsWith(target));
}

function navLinks(ctx, path) {
  return ctx.config.navigation.map((item) => html`<a class="site-nav__link" href="${item.href}"${isCurrent(item.href, path) ? html` aria-current="page"` : ''}>${item.label}</a>`);
}

function brand(ctx) {
  const { config, assets } = ctx;
  return html`<a class="site-header__brand" href="/">${assets.logo
    ? html`<img class="site-header__logo" src="${assets.logo.src}" width="${assets.logo.width}" height="${assets.logo.height}" alt="${config.business.name}">`
    : config.business.name}</a>`;
}

function header(ctx, path) {
  const { config } = ctx;
  const phone = config.business.phone;
  const hideCtaSmall = config.stickyCta.enabled;
  return html`<!-- header:start -->
  <header class="site-header">
    <div class="container site-header__inner">
      ${brand(ctx)}
      <nav class="site-header__nav site-nav" aria-label="Hoofdnavigatie">
        ${navLinks(ctx, path)}
      </nav>
      <div class="site-header__actions">
        ${phone ? html`<a class="site-nav__phone" href="${telHref(phone)}">${icon('phone')}<span>${phone}</span></a>` : ''}
        <a class="btn btn--primary btn--small${hideCtaSmall ? ' site-header__cta' : ''}" href="${config.cta.href}"${isCurrent(config.cta.href, path) ? html` aria-current="page"` : ''}>${config.cta.label}</a>
        <details class="mobile-nav">
          <summary class="mobile-nav__toggle">${icon('menu')}<span>Menu</span></summary>
          <nav class="mobile-nav__panel" aria-label="Mobiele navigatie">
            ${navLinks(ctx, path)}
            ${phone ? html`<a class="site-nav__link" href="${telHref(phone)}">Bel ${phone}</a>` : ''}
          </nav>
        </details>
      </div>
    </div>
  </header>
  <!-- header:end -->`;
}

function footer(ctx) {
  const { config } = ctx;
  const b = config.business;
  const social = Object.entries(b.social ?? {}).filter(([, url]) => url);
  const label = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X', pinterest: 'Pinterest' };
  return html`<!-- footer:start -->
  <footer class="site-footer">
    <div class="container">
      <div class="site-footer__grid">
        <div>
          <h2 class="site-footer__title">${b.name}</h2>
          ${b.tagline ? html`<p class="site-footer__text">${b.tagline}</p>` : ''}
          ${b.address?.street ? html`<p class="site-footer__text">${b.address.street}<br>${b.address.postalCode} ${b.address.city}</p>` : ''}
        </div>
        <div>
          <h2 class="site-footer__title">Contact</h2>
          <ul class="site-footer__list">
            ${b.phone ? html`<li><a href="${telHref(b.phone)}">${b.phone}</a></li>` : ''}
            <li><a href="mailto:${b.email}">${b.email}</a></li>
            ${b.whatsapp ? html`<li><a href="${whatsappHref(b.whatsapp)}">WhatsApp</a></li>` : ''}
            ${b.openingHours.map((h) => html`<li>${formatHours(h)}</li>`)}
          </ul>
        </div>
        <div>
          <h2 class="site-footer__title">Navigatie</h2>
          <ul class="site-footer__list">
            ${config.navigation.map((item) => html`<li><a href="${item.href}">${item.label}</a></li>`)}
            <li><a href="${config.cta.href}">${config.cta.label}</a></li>
          </ul>
        </div>
        ${social.length ? html`<div>
          <h2 class="site-footer__title">Volg ons</h2>
          <ul class="site-footer__list">
            ${social.map(([key, url]) => html`<li><a href="${url}" rel="noopener">${label[key] ?? key}</a></li>`)}
          </ul>
        </div>` : ''}
      </div>
      <p class="site-footer__legal">© ${new Date().getFullYear()} ${b.legalName || b.name}${b.kvk ? html` · KvK ${b.kvk}` : ''}${b.vat ? html` · btw ${b.vat}` : ''} · <a href="/privacy/">Privacy</a></p>
    </div>
  </footer>
  <!-- footer:end -->`;
}

function stickyCta(ctx) {
  const { config } = ctx;
  const s = config.stickyCta;
  if (!s.enabled) return '';
  const phone = s.showPhone && config.business.phone;
  return html`<div class="sticky-cta" role="region" aria-label="Snel contact">
    ${phone ? html`<a class="btn btn--outline" href="${telHref(phone)}">${icon('phone')}Bellen</a>` : ''}
    <a class="btn btn--primary" href="${s.href}">${s.label}</a>
  </div>`;
}

export function layout(ctx, page, main) {
  const { config } = ctx;
  const sticky = config.stickyCta.enabled && !page.hideStickyCta;
  return `<!DOCTYPE html>
<html lang="${config.site.lang}">
${head(ctx, page).value}
<body${sticky ? ' class="has-sticky-cta"' : ''}>
  <a class="skip-link" href="#main">Direct naar inhoud</a>
${config.notice ? html`  <aside class="notice" aria-label="Mededeling"><div class="container">${config.notice}</div></aside>\n`.value : ''}  ${header(ctx, page.path).value}

  <main id="main">
${main.value ?? main}
  </main>

  ${footer(ctx).value}
  ${sticky ? stickyCta(ctx).value : ''}
</body>
</html>
`;
}
