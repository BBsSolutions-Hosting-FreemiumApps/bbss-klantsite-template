// Head-blok en gestructureerde data (schema.org) per pagina.

import { html, jsonLd } from '../lib/html.mjs';

const DAY_URI = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };

export function absolute(config, path) {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  return config.site.url + (path.startsWith('/') ? path : `/${path}`);
}

export function pageTitle(config, title) {
  return title ? `${title} — ${config.business.name}` : `${config.business.name} — ${config.business.tagline || ''}`.replace(/ — $/, '');
}

export function localBusiness(ctx) {
  const { config, assets, reviews } = ctx;
  const b = config.business;
  const data = {
    '@context': 'https://schema.org',
    '@type': b.type || 'LocalBusiness',
    '@id': `${config.site.url}/#organisatie`,
    name: b.name,
    description: b.description,
    url: `${config.site.url}/`,
    email: b.email,
    telephone: b.phone || undefined,
    image: assets.og ? absolute(config, assets.og) : undefined,
    logo: assets.logo ? absolute(config, assets.logo.largest) : undefined,
    priceRange: b.priceRange || undefined,
    address: b.address?.street ? {
      '@type': 'PostalAddress',
      streetAddress: b.address.street,
      postalCode: b.address.postalCode,
      addressLocality: b.address.city,
      addressCountry: b.address.country,
    } : undefined,
    geo: b.geo?.latitude ? { '@type': 'GeoCoordinates', latitude: b.geo.latitude, longitude: b.geo.longitude } : undefined,
    areaServed: b.areaServed?.length ? b.areaServed : undefined,
    openingHoursSpecification: b.openingHours?.length ? b.openingHours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days.map((d) => `https://schema.org/${DAY_URI[d] ?? d}`),
      opens: h.opens,
      closes: h.closes,
    })) : undefined,
    sameAs: Object.values(b.social ?? {}).filter(Boolean),
  };
  if (!data.sameAs.length) delete data.sameAs;
  // Bewust géén aggregateRating: Google toont geen sterren voor reviews die een
  // bedrijf over zichzelf publiceert, en verzamelde Google-reviews mogen niet
  // als eigen markup worden hergebruikt.
  void reviews;
  return data;
}

export function faqPage(items) {
  if (!items?.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function breadcrumbList(config, crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.label,
      item: absolute(config, crumb.href),
    })),
  };
}

export function blogPosting(ctx, post) {
  const { config } = ctx;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated || post.date,
    image: post.cover ? absolute(config, post.cover.largest) : undefined,
    author: { '@type': post.author ? 'Person' : 'Organization', name: post.author || config.business.name },
    publisher: { '@id': `${config.site.url}/#organisatie` },
    mainEntityOfPage: absolute(config, post.path),
  };
}

export function head(ctx, page) {
  const { config, assets } = ctx;
  const title = pageTitle(config, page.title);
  const description = page.description || config.business.description;
  const url = absolute(config, page.path);
  const image = absolute(config, page.ogImage || assets.og);
  const noindex = page.noindex || config.seo.noindex;
  return html`<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
${noindex ? html`  <meta name="robots" content="noindex, follow">\n` : ''}  <link rel="canonical" href="${url}">
  <meta property="og:site_name" content="${config.business.name}">
  <meta property="og:title" content="${page.title || title}">
  <meta property="og:description" content="${description}">
  <meta property="og:type" content="${page.ogType || 'website'}">
  <meta property="og:url" content="${url}">
${image ? html`  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">\n` : ''}  <meta property="og:locale" content="${config.site.locale}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="${config.brand.colors.primary}">
${assets.icons?.svg ? html`  <link rel="icon" type="image/svg+xml" href="${assets.icons.svg}">\n` : ''}${assets.icons?.png ? html`  <link rel="icon" type="image/png" sizes="32x32" href="${assets.icons.png}">
  <link rel="apple-touch-icon" href="${assets.icons.apple}">\n` : ''}  <link rel="stylesheet" href="/css/style.css?v=${ctx.version}">
${ctx.posts.length ? html`  <link rel="alternate" type="application/rss+xml" title="${config.blog.title} — ${config.business.name}" href="/blog/feed.xml">\n` : ''}${(page.jsonLd ?? []).filter(Boolean).map((data) => html`  ${jsonLd(data)}\n`)}  <script src="/js/site.js?v=${ctx.version}" defer></script>
${page.turnstile ? html`  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>\n` : ''}</head>`;
}
