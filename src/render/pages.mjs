// Alle pagina's van de site. Elke functie geeft { path, title, html, ... } terug.

import { html, raw } from '../lib/html.mjs';
import { formatDate, telHref, whatsappHref } from '../lib/text.mjs';
import { layout } from './layout.mjs';
import { blogPosting, breadcrumbList, faqPage, localBusiness } from './seo.mjs';
import * as s from './sections.mjs';

const HOME_SECTIONS = {
  hero: s.hero,
  trust: s.trust,
  services: s.services,
  gallery: (ctx) => s.gallery(ctx),
  reviews: (ctx) => s.reviews(ctx),
  about: s.about,
  videos: (ctx) => s.videos(ctx),
  blog: s.blog,
  faq: s.faq,
  cta: s.ctaSection,
  contact: (ctx) => s.contact(ctx, { path: '/' }),
};

function page(ctx, meta, main) {
  return { ...meta, html: layout(ctx, meta, main) };
}

function crumbs(...items) {
  return [{ label: 'Home', href: '/' }, ...items];
}

function subpage(ctx, { path, title, description, intro, trail, body, jsonLd = [], noindex, ogImage, ogType, turnstile, hideStickyCta }) {
  const meta = { path, title, description, noindex, ogImage, ogType, turnstile, hideStickyCta,
    jsonLd: [...jsonLd, trail ? breadcrumbList(ctx.config, trail) : null] };
  return page(ctx, meta, html`${s.pageHeader({ title, intro, crumbs: trail })}${body}`);
}

export function home(ctx) {
  const { config } = ctx;
  const sections = config.home.sections.map((name) => HOME_SECTIONS[name](ctx));
  const hasForm = config.home.sections.includes('contact');
  return page(ctx, {
    path: '/',
    title: '',
    description: config.business.description,
    jsonLd: [localBusiness(ctx), config.home.sections.includes('faq') ? faqPage(config.faq.items) : null],
    turnstile: hasForm && Boolean(config.contact.form.turnstileSiteKey),
  }, html`${sections}`);
}

export function photos(ctx) {
  const g = ctx.config.gallery;
  return subpage(ctx, {
    path: '/fotos/', title: g.title, intro: g.intro, description: g.description || g.intro,
    trail: crumbs({ label: g.title, href: '/fotos/' }),
    body: html`${s.gallery(ctx, { full: true })}    <section class="section" data-section="cta"><div class="container">${s.inlineCta(ctx)}</div></section>\n`,
  });
}

export function videos(ctx) {
  const v = ctx.config.videos;
  return subpage(ctx, {
    path: '/videos/', title: v.title, intro: v.intro, description: v.description || v.intro,
    trail: crumbs({ label: v.title, href: '/videos/' }),
    body: html`${s.videos(ctx, { full: true })}    <section class="section" data-section="cta"><div class="container">${s.inlineCta(ctx)}</div></section>\n`,
  });
}

export function reviews(ctx) {
  const r = ctx.config.reviews;
  return subpage(ctx, {
    path: '/reviews/', title: r.title, intro: r.intro, description: r.description || r.intro,
    trail: crumbs({ label: r.title, href: '/reviews/' }),
    body: html`${s.reviews(ctx, { full: true })}    <section class="section" data-section="cta"><div class="container">${s.inlineCta(ctx)}</div></section>\n`,
  });
}

export function blogIndex(ctx) {
  const b = ctx.config.blog;
  return subpage(ctx, {
    path: '/blog/', title: b.title, intro: b.intro, description: b.description || b.intro,
    trail: crumbs({ label: b.title, href: '/blog/' }),
    body: html`    <section class="section" id="artikelen" data-section="posts">
      <div class="container">
        ${s.postCards(ctx.posts)}
      </div>
    </section>\n`,
  });
}

export function blogPost(ctx, post) {
  const b = ctx.config.blog;
  const others = ctx.posts.filter((p) => p !== post).slice(0, 2);
  return subpage(ctx, {
    path: post.path, title: post.title, description: post.description, ogType: 'article',
    ogImage: post.og,
    trail: crumbs({ label: b.title, href: '/blog/' }, { label: post.title, href: post.path }),
    jsonLd: [blogPosting(ctx, post)],
    body: html`    <article class="section" id="artikel" data-section="text">
      <div class="container container--narrow">
        <p class="post__meta"><time datetime="${post.date}">${formatDate(post.date)}</time>${post.author ? ` · ${post.author}` : ''} · ${post.readingMinutes} min lezen</p>
        ${post.cover ? s.img(post.cover, { alt: post.coverAlt || '', className: 'post__cover', sizes: '(min-width: 48rem) 45rem, 100vw', priority: true }) : ''}
        <div class="post__body">
          ${raw(post.html)}
        </div>
        ${s.inlineCta(ctx)}
      </div>
    </article>
${others.length ? html`    <section class="section section--alt" id="meer-artikelen" data-section="posts">
      <div class="container">
        <h2 class="section__title">Lees ook</h2>
        ${s.postCards(others)}
      </div>
    </section>\n` : ''}`,
  });
}

export function contentPage(ctx, entry) {
  return subpage(ctx, {
    path: entry.path, title: entry.title, intro: entry.intro, description: entry.description || entry.intro,
    ogImage: entry.og,
    trail: crumbs({ label: entry.title, href: entry.path }),
    body: html`    <section class="section" id="inhoud" data-section="text">
      <div class="container container--narrow">
        <div class="post__body">${raw(entry.html)}</div>
        ${entry.cta === false ? '' : s.inlineCta(ctx)}
      </div>
    </section>\n`,
  });
}

export function contact(ctx) {
  const c = ctx.config.contact;
  return subpage(ctx, {
    path: '/contact/', title: c.title, description: c.description || c.intro,
    trail: crumbs({ label: c.title, href: '/contact/' }),
    jsonLd: [localBusiness(ctx)],
    turnstile: Boolean(c.form.turnstileSiteKey),
    hideStickyCta: true,
    body: s.contact(ctx, { path: '/contact/', standalone: true }),
  });
}

function alternatives(ctx) {
  const b = ctx.config.business;
  return html`<div class="btn-group">
          ${b.phone ? html`<a class="btn btn--primary" href="${telHref(b.phone)}">Bel ${b.phone}</a>` : ''}
          ${b.whatsapp ? html`<a class="btn btn--outline" href="${whatsappHref(b.whatsapp)}">WhatsApp</a>` : ''}
          <a class="btn btn--outline" href="mailto:${b.email}">Mail ${b.email}</a>
        </div>`;
}

export function thanks(ctx) {
  const t = ctx.config.contact.thanks;
  return subpage(ctx, {
    path: '/bedankt/', title: t.title, noindex: true, hideStickyCta: true,
    body: html`    <section class="section" id="bedankt" data-section="text">
      <div class="container prose">
        ${t.text ? html`<p>${t.text}</p>` : ''}
        ${t.nextSteps?.length ? html`<ol class="steps">${t.nextSteps.map((step) => html`<li>${step}</li>`)}</ol>` : ''}
        <div class="btn-group">
          ${ctx.gallery.length ? html`<a class="btn btn--primary" href="/fotos/">Bekijk ons werk</a>` : ''}
          <a class="btn btn--outline" href="/">Terug naar de homepage</a>
        </div>
      </div>
    </section>\n`,
  });
}

export function formError(ctx) {
  const e = ctx.config.contact.error;
  return subpage(ctx, {
    path: '/formulier-fout/', title: e.title, noindex: true, hideStickyCta: true,
    body: html`    <section class="section" id="fout" data-section="text">
      <div class="container prose">
        <p>${e.text || 'Er ging iets mis bij het versturen. Je gegevens zijn niet bij ons aangekomen. Probeer het opnieuw of neem direct contact op.'}</p>
        ${alternatives(ctx)}
        <p><a href="/contact/#formulier">Terug naar het formulier</a></p>
      </div>
    </section>\n`,
  });
}

export function privacy(ctx) {
  const p = ctx.config.privacy;
  const b = ctx.config.business;
  return subpage(ctx, {
    path: '/privacy/', title: 'Privacyverklaring',
    description: `Privacyverklaring van ${b.name}: welke gegevens worden verwerkt en welke rechten je hebt.`,
    trail: crumbs({ label: 'Privacy', href: '/privacy/' }),
    body: html`    <section class="section" id="privacy" data-section="text">
      <div class="container prose">
        ${p.updated ? html`<p>Laatst bijgewerkt: ${p.updated}</p>` : ''}
        ${p.sections.map((sec) => html`<h2>${sec.title}</h2>${(Array.isArray(sec.text) ? sec.text : [sec.text]).map((t) => html`<p>${t}</p>`)}`)}
        <h2>Contact</h2>
        <p>${b.legalName || b.name}${b.address?.street ? html`, ${b.address.street}, ${b.address.postalCode} ${b.address.city}` : ''} · <a href="mailto:${b.email}">${b.email}</a>${b.kvk ? ` · KvK ${b.kvk}` : ''}</p>
      </div>
    </section>\n`,
  });
}

export function notFound(ctx) {
  return {
    ...subpage(ctx, {
      path: '/404', title: 'Pagina niet gevonden', noindex: true,
      body: html`    <section class="section" id="niet-gevonden" data-section="text">
      <div class="container prose">
        <p>Deze pagina bestaat niet (meer). Misschien helpt een van deze links.</p>
        <div class="btn-group">
          <a class="btn btn--primary" href="/">Naar de homepage</a>
          <a class="btn btn--outline" href="${ctx.config.cta.href}">${ctx.config.cta.label}</a>
        </div>
      </div>
    </section>\n`,
    }),
    file: '404.html',
  };
}
