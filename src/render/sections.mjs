// Herbruikbare secties. Elke sectie krijgt een anker-id én data-section.

import { html, raw } from '../lib/html.mjs';
import { formatDate, telHref, whatsappHref } from '../lib/text.mjs';
import { icon } from './icons.mjs';
import { formatHours } from './layout.mjs';

export function img(image, { alt = '', sizes = '100vw', className = '', priority = false } = {}) {
  if (!image) return '';
  return html`<img${className ? html` class="${className}"` : ''} src="${image.src}"${image.srcset ? html` srcset="${image.srcset}" sizes="${sizes}"` : ''} width="${image.width}" height="${image.height}" alt="${alt}"${priority ? html` fetchpriority="high"` : html` loading="lazy"`} decoding="async">`;
}

function sectionHeader(title, intro, level = 'h2') {
  return html`<div class="section__header">
        ${raw(`<${level} class="section__title">`)}${title}${raw(`</${level}>`)}
        ${intro ? html`<p class="section__intro">${intro}</p>` : ''}
      </div>`;
}

function more(href, label) {
  return html`<p class="section__more"><a class="btn btn--outline" href="${href}">${label}${icon('arrow')}</a></p>`;
}

export function stars(rating, max = 5) {
  const full = Math.round(Number(rating) || 0);
  return html`<span class="stars" role="img" aria-label="${String(rating).replace('.', ',')} van ${max} sterren">${Array.from({ length: max }, (_, i) => icon('star', i < full ? 'icon' : 'icon icon--empty'))}</span>`;
}

export function pageHeader({ title, intro, crumbs }) {
  return html`    <section class="page-header" id="page-header" data-section="page-header">
      <div class="container">
        ${crumbs?.length > 1 ? html`<nav class="breadcrumbs" aria-label="Kruimelpad"><ol>
          ${crumbs.map((c, i) => (i === crumbs.length - 1
            ? html`<li><span aria-current="page">${c.label}</span></li>`
            : html`<li><a href="${c.href}">${c.label}</a></li>`))}
        </ol></nav>` : ''}
        <h1 class="page-header__title">${title}</h1>
        ${intro ? html`<p class="page-header__intro">${intro}</p>` : ''}
      </div>
    </section>\n`;
}

export function hero(ctx) {
  const { config, images, reviewSummary } = ctx;
  const h = config.home.hero;
  const image = images.hero;
  return html`    <section class="hero" id="hero" data-section="hero">
      <div class="container hero__inner${image ? ' hero__inner--media' : ''}">
        <div>
          ${h.eyebrow ? html`<p class="hero__eyebrow">${h.eyebrow}</p>` : ''}
          <h1 class="hero__title">${h.title || config.business.name}</h1>
          ${h.subtitle ? html`<p class="hero__subtitle">${h.subtitle}</p>` : ''}
          ${h.usps?.length ? html`<ul class="hero__usps">${h.usps.map((u) => html`<li class="hero__usp">${icon('check')}<span>${u}</span></li>`)}</ul>` : ''}
          <div class="btn-group">
            <a class="btn btn--primary" href="${h.primaryCta?.href || config.cta.href}">${h.primaryCta?.label || config.cta.label}</a>
            ${h.secondaryCta?.label ? html`<a class="btn btn--outline" href="${h.secondaryCta.href}">${h.secondaryCta.label}</a>` : ''}
          </div>
          ${reviewSummary ? html`<p class="hero__rating">${stars(reviewSummary.rating)} <strong>${reviewSummary.label}</strong> uit ${reviewSummary.count} beoordelingen${reviewSummary.source ? ` op ${reviewSummary.source}` : ''}</p>` : ''}
        </div>
        ${image ? html`<div class="hero__media">${img(image, { alt: h.imageAlt || '', sizes: '(min-width: 60em) 34rem, 100vw', priority: true })}</div>` : ''}
      </div>
    </section>\n`;
}

export function trust(ctx) {
  const items = ctx.config.home.trust;
  if (!items?.length) return '';
  return html`    <section class="trust" id="vertrouwen" data-section="trust" aria-label="Kerncijfers">
      <div class="container">
        <ul class="trust__list">
          ${items.map((t) => html`<li><span class="trust__value">${t.value}</span> <span class="trust__label">${t.label}</span></li>`)}
        </ul>
      </div>
    </section>\n`;
}

export function services(ctx) {
  const s = ctx.config.home.services;
  if (!s.items?.length) return '';
  return html`    <section class="section" id="diensten" data-section="services">
      <div class="container">
        ${sectionHeader(s.title, s.intro)}
        <div class="cards">
          ${s.items.map((item) => html`<article class="card">
            <span class="card__icon">${icon(item.icon || 'check')}</span>
            <h3 class="card__title">${item.title}</h3>
            <p class="card__text">${item.text}</p>
            ${item.href ? html`<a class="card__link" href="${item.href}">${item.linkLabel || 'Meer weten'}<span class="visually-hidden"> over ${item.title}</span></a>` : ''}
          </article>`)}
        </div>
      </div>
    </section>\n`;
}

export function galleryGrid(items) {
  return html`<ul class="gallery" data-lightbox-group>
          ${items.map((item) => html`<li class="gallery__item">
            <a class="gallery__link" href="${item.image.largest}" data-lightbox data-caption="${item.caption || item.alt}">
              ${img(item.image, { alt: item.alt, className: 'gallery__image', sizes: '(min-width: 72rem) 17rem, (min-width: 40em) 33vw, 50vw' })}
            </a>
            ${item.caption ? html`<p class="gallery__caption">${item.caption}</p>` : ''}
          </li>`)}
        </ul>`;
}

export function gallery(ctx, { full = false } = {}) {
  const g = ctx.config.gallery;
  const items = full ? ctx.gallery : ctx.gallery.slice(0, g.homeLimit);
  if (!items.length) return '';
  return html`    <section class="section${full ? '' : ' section--alt'}" id="fotos" data-section="gallery">
      <div class="container">
        ${full ? '' : sectionHeader(g.title, g.intro)}
        ${galleryGrid(items)}
        ${!full && ctx.gallery.length > items.length ? more('/fotos/', `Bekijk alle ${ctx.gallery.length} foto's`) : ''}
      </div>
    </section>\n`;
}

function videoItem(video) {
  const poster = video.poster ? img(video.poster, { alt: '', className: 'video__poster', sizes: '(min-width: 48em) 34rem, 100vw' }) : '';
  if (video.type === 'file') {
    return html`<figure class="video">
            <div class="video__frame"><video controls preload="none" playsinline${video.poster ? html` poster="${video.poster.src}"` : ''}${video.width ? html` width="${video.width}" height="${video.height}"` : ''}>
              <source src="${video.src}" type="${video.mime}">
              <a href="${video.src}">Download de video: ${video.title}</a>
            </video></div>
            <figcaption class="video__caption">${video.title}</figcaption>
          </figure>`;
  }
  const isYoutube = video.type === 'youtube';
  const watch = isYoutube ? `https://www.youtube.com/watch?v=${video.id}` : `https://vimeo.com/${video.id}`;
  const embed = isYoutube
    ? `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`
    : `https://player.vimeo.com/video/${video.id}?autoplay=1&dnt=1`;
  const platform = isYoutube ? 'YouTube' : 'Vimeo';
  return html`<figure class="video">
            <a class="video__frame" href="${watch}" data-video-embed="${embed}" data-video-title="${video.title}">
              ${poster}
              <span class="video__play">${icon('play')}<span>Speel video af<span class="visually-hidden">: ${video.title}</span></span></span>
            </a>
            <figcaption class="video__caption">${video.title}<p class="video__note">Bij afspelen wordt de video van ${platform} geladen.</p></figcaption>
          </figure>`;
}

export function videos(ctx, { full = false } = {}) {
  const v = ctx.config.videos;
  const items = full ? ctx.videos : ctx.videos.slice(0, v.homeLimit);
  if (!items.length) return '';
  return html`    <section class="section" id="videos" data-section="videos">
      <div class="container">
        ${full ? '' : sectionHeader(v.title, v.intro)}
        <div class="videos">
          ${items.map(videoItem)}
        </div>
        ${!full && ctx.videos.length > items.length ? more('/videos/', "Bekijk alle video's") : ''}
      </div>
    </section>\n`;
}

export function reviewList(items, carousel = false) {
  return html`<ul class="reviews${carousel ? ' reviews--carousel' : ''}">
          ${items.map((r) => html`<li><figure class="review">
            ${r.rating ? stars(r.rating) : ''}
            <blockquote class="review__quote"><p>${r.text}</p></blockquote>
            <figcaption class="review__author"><span class="review__name">${r.name}</span>${r.context ? `, ${r.context}` : ''}${r.source === 'google' ? ' · via Google' : ''}${r.date ? html` · <time datetime="${r.date}">${formatDate(r.date)}</time>` : ''}</figcaption>
          </figure></li>`)}
        </ul>`;
}

function ratingSummary(summary) {
  if (!summary) return '';
  return html`<div class="rating-summary">
          <span class="rating-summary__score">${summary.label}</span>
          ${stars(summary.rating)}
          <span>${summary.count} beoordelingen${summary.source ? ` op ${summary.source}` : ''}</span>
          ${summary.url ? html`<a href="${summary.url}" rel="noopener">Bekijk alle reviews${summary.source ? ` op ${summary.source}` : ''}</a>` : ''}
        </div>`;
}

export function reviews(ctx, { full = false } = {}) {
  const r = ctx.config.reviews;
  const items = full ? ctx.reviews : ctx.reviews.slice(0, r.homeLimit);
  if (!items.length) return '';
  return html`    <section class="section${full ? '' : ' section--alt'}" id="reviews" data-section="reviews">
      <div class="container">
        ${full ? '' : sectionHeader(r.title, r.intro)}
        ${ratingSummary(ctx.reviewSummary)}
        ${reviewList(items, !full)}
        ${!full && ctx.reviews.length > items.length ? more('/reviews/', 'Lees alle reviews') : ''}
      </div>
    </section>\n`;
}

export function about(ctx) {
  const a = ctx.config.home.about;
  if (!a.title && !a.text?.length) return '';
  const image = ctx.images.about;
  return html`    <section class="section" id="over" data-section="about">
      <div class="container about${image ? ' about--media' : ''}">
        <div>
          <h2 class="section__title">${a.title}</h2>
          ${(a.text ?? []).map((p) => html`<p>${p}</p>`)}
          ${a.cta?.label ? html`<a class="btn btn--primary" href="${a.cta.href}">${a.cta.label}</a>` : ''}
        </div>
        ${image ? img(image, { alt: a.imageAlt || '', className: 'about__image', sizes: '(min-width: 56em) 34rem, 100vw' }) : ''}
      </div>
    </section>\n`;
}

export function postCards(posts) {
  return html`<div class="cards">
          ${posts.map((p) => html`<article class="card card--post">
            ${p.cover ? img(p.cover, { alt: '', className: 'card__image', sizes: '(min-width: 72rem) 22rem, (min-width: 40em) 50vw, 100vw' }) : ''}
            <div class="card__body">
              <p class="card__meta"><time datetime="${p.date}">${formatDate(p.date)}</time> · ${p.readingMinutes} min lezen</p>
              <h3 class="card__title"><a href="${p.path}">${p.title}</a></h3>
              <p class="card__text">${p.description}</p>
            </div>
          </article>`)}
        </div>`;
}

export function blog(ctx) {
  const b = ctx.config.blog;
  const posts = ctx.posts.slice(0, b.homeLimit);
  if (!posts.length) return '';
  return html`    <section class="section section--alt" id="blog" data-section="posts">
      <div class="container">
        ${sectionHeader(b.title, b.intro)}
        ${postCards(posts)}
        ${ctx.posts.length > posts.length ? more('/blog/', 'Alle artikelen') : ''}
      </div>
    </section>\n`;
}

export function faq(ctx) {
  const f = ctx.config.faq;
  if (!f.items?.length) return '';
  return html`    <section class="section" id="faq" data-section="faq">
      <div class="container">
        ${sectionHeader(f.title, f.intro)}
        <div class="faq">
          ${f.items.map((item, i) => html`<details class="faq__item"${i === 0 && f.firstOpen ? ' open' : ''}>
            <summary>${item.question}</summary>
            <p class="faq__answer">${item.answer}</p>
          </details>`)}
        </div>
      </div>
    </section>\n`;
}

export function ctaSection(ctx) {
  const c = ctx.config.home.cta;
  if (!c?.title) return '';
  return html`    <section class="section section--accent" id="cta" data-section="cta">
      <div class="container cta-box">
        <h2 class="cta-box__title">${c.title}</h2>
        ${c.text ? html`<p class="cta-box__text">${c.text}</p>` : ''}
        <div class="btn-group">
          <a class="btn btn--accent" href="${c.button?.href || ctx.config.cta.href}">${c.button?.label || ctx.config.cta.label}</a>
          ${ctx.config.business.phone ? html`<a class="btn btn--outline" href="${telHref(ctx.config.business.phone)}">${icon('phone')}Bel ${ctx.config.business.phone}</a>` : ''}
        </div>
      </div>
    </section>\n`;
}

// Een kleine CTA aan het eind van blogartikelen en subpagina's.
export function inlineCta(ctx) {
  const c = ctx.config.contact;
  return html`<aside class="cta-box cta-box--inline" aria-label="Contact">
          <h2 class="cta-box__title">${c.inlineTitle || c.title}</h2>
          ${c.intro ? html`<p class="cta-box__text">${c.intro}</p>` : ''}
          <a class="btn btn--primary" href="${ctx.config.cta.href}">${ctx.config.cta.label}</a>
        </aside>`;
}

export function leadForm(ctx, path) {
  const { config } = ctx;
  const f = config.contact.form;
  const serviceOptions = config.home.services.items.map((s) => s.title);
  const phoneRequired = f.phone === 'required';
  const field = (id, label, input, optional = false) => html`<div class="form__field">
            <label class="form__label" for="lead-${id}">${label}${optional ? html` <span class="form__optional">(optioneel)</span>` : ''}</label>
            ${input}
            <p class="form__error" id="lead-${id}-error"></p>
          </div>`;
  return html`<form class="form" id="formulier" method="post" action="${f.endpoint}" data-lead-form>
          ${f.title ? html`<h2 class="form__title">${f.title}</h2>` : ''}
          <div class="form__row">
            ${field('name', 'Naam', html`<input class="form__input" id="lead-name" name="name" type="text" autocomplete="name" required minlength="2" maxlength="100" aria-describedby="lead-name-error">`)}
            ${field('email', 'E-mailadres', html`<input class="form__input" id="lead-email" name="email" type="email" autocomplete="email" required maxlength="254" aria-describedby="lead-email-error">`)}
          </div>
          ${f.phone !== 'off' || (f.service && serviceOptions.length) ? html`<div class="form__row">
            ${f.phone !== 'off' ? field('phone', 'Telefoonnummer', html`<input class="form__input" id="lead-phone" name="phone" type="tel" autocomplete="tel" maxlength="40"${phoneRequired ? ' required' : ''} aria-describedby="lead-phone-error">`, !phoneRequired) : ''}
            ${f.service && serviceOptions.length ? field('service', 'Onderwerp', html`<select class="form__input" id="lead-service" name="service" aria-describedby="lead-service-error">
              <option value="">Maak een keuze</option>
              ${serviceOptions.map((s) => html`<option>${s}</option>`)}
              <option>Iets anders</option>
            </select>`, true) : ''}
          </div>` : ''}
          ${field('message', f.messageLabel, html`<textarea class="form__input" id="lead-message" name="message" rows="5" required minlength="10" maxlength="3000" aria-describedby="lead-message-error"></textarea>`)}
          <div class="form__trap" aria-hidden="true">
            <label for="lead-website">Laat dit veld leeg</label>
            <input id="lead-website" name="website" type="text" tabindex="-1" autocomplete="off">
          </div>
          <input type="hidden" name="site" value="${config.site.id}">
          <input type="hidden" name="page" value="${path}">
          <input type="hidden" name="utm_source" value="">
          <input type="hidden" name="utm_medium" value="">
          <input type="hidden" name="utm_campaign" value="">
          <input type="hidden" name="ts" value="">
          ${f.turnstileSiteKey ? html`<div class="cf-turnstile" data-sitekey="${f.turnstileSiteKey}" data-language="${config.site.lang}"></div>` : ''}
          <button class="btn btn--primary btn--block" type="submit">${f.submitLabel}</button>
          <p class="form__privacy">${f.privacyText} Lees onze <a href="/privacy/">privacyverklaring</a>.</p>
          <p class="form__status" role="status" aria-live="polite"></p>
        </form>`;
}

export function contactDetails(ctx) {
  const b = ctx.config.business;
  return html`<address class="contact__details">
            ${b.phone ? html`<span class="contact__detail">${icon('phone')}<a href="${telHref(b.phone)}">${b.phone}</a></span>` : ''}
            <span class="contact__detail">${icon('mail')}<a href="mailto:${b.email}">${b.email}</a></span>
            ${b.whatsapp ? html`<span class="contact__detail">${icon('chat')}<a href="${whatsappHref(b.whatsapp)}">Stuur een WhatsApp-bericht</a></span>` : ''}
            ${b.address?.street ? html`<span class="contact__detail">${icon('pin')}<span>${b.address.street}, ${b.address.postalCode} ${b.address.city}</span></span>` : ''}
            ${b.openingHours.length ? html`<span class="contact__detail">${icon('clock')}<span>${b.openingHours.map((h, i) => html`${i ? html`<br>` : ''}${formatHours(h)}`)}</span></span>` : ''}
          </address>`;
}

export function contact(ctx, { path = '/', standalone = false } = {}) {
  const c = ctx.config.contact;
  return html`    <section class="section section--alt" id="contact" data-section="contact">
      <div class="container contact">
        <div>
          ${standalone ? '' : html`<h2 class="section__title">${c.title}</h2>`}
          ${c.intro ? html`<p class="section__intro">${c.intro}</p>` : ''}
          ${c.benefits?.length ? html`<ul class="contact__benefits">${c.benefits.map((b) => html`<li class="contact__benefit">${icon('check')}<span>${b}</span></li>`)}</ul>` : ''}
          ${contactDetails(ctx)}
        </div>
        ${leadForm(ctx, path)}
      </div>
    </section>\n`;
}
