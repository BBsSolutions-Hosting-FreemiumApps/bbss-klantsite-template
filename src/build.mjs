// Bouwt de complete statische site in ./dist uit site.config.json, content/ en media/.
// Gebruik: npm run build. Draai nooit handmatige wijzigingen in dist/: die worden overschreven.

import { createHash } from 'node:crypto';
import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { findPlaceholders, loadConfig } from './lib/config.mjs';
import { escape } from './lib/html.mjs';
import { createImagePipeline, IMAGE_EXTENSIONS } from './lib/images.mjs';
import { imageRefs, parseFrontmatter, plainText, renderMarkdown } from './lib/markdown.mjs';
import { humanize, slugify, truncate } from './lib/text.mjs';
import { contrastWarnings, designTokens, fontFaces } from './lib/tokens.mjs';
import * as pages from './render/pages.mjs';
import { absolute } from './render/seo.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VIDEO_TYPES = { '.mp4': 'video/mp4', '.webm': 'video/webm' };

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

async function listFiles(dir, extensions) {
  if (!(await exists(dir))) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && !e.name.startsWith('.') && extensions.has(extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }));
}

async function loadMarkdownDir(root, folder, pipeline, warnings, kind) {
  const dir = join(root, folder);
  const files = await listFiles(dir, new Set(['.md']));
  const entries = [];
  for (const file of files) {
    const source = await readFile(join(dir, file), 'utf8');
    const { data, body } = parseFrontmatter(source);
    if (data.draft === true) continue;
    const slug = data.slug || slugify(file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''));
    if (!data.title) warnings.push(`${folder}/${file}: frontmatter "title" ontbreekt.`);
    if (kind === 'post' && !/^\d{4}-\d{2}-\d{2}$/.test(String(data.date ?? ''))) warnings.push(`${folder}/${file}: frontmatter "date" moet JJJJ-MM-DD zijn.`);
    const images = new Map();
    for (const ref of imageRefs(body)) {
      try { images.set(ref, await pipeline.image(ref)); } catch (error) { warnings.push(`${folder}/${file}: ${error.message}`); }
    }
    const text = plainText(body);
    const cover = data.cover ? await pipeline.image(data.cover) : null;
    entries.push({
      ...data,
      slug,
      file,
      title: data.title || humanize(slug),
      description: data.description || truncate(text, 155),
      cover,
      og: data.cover ? await pipeline.ogImage(data.cover) : null,
      readingMinutes: Math.max(1, Math.round(text.split(' ').length / 200)),
      html: renderMarkdown(body, images),
    });
  }
  return entries;
}

async function loadReviews(root, config, warnings) {
  const manual = (config.reviews.items ?? []).map((r) => ({ ...r }));
  let google = null;
  const file = config.reviews.googleFile && join(root, config.reviews.googleFile);
  if (file && (await exists(file))) {
    try { google = JSON.parse(await readFile(file, 'utf8')); }
    catch { warnings.push(`${config.reviews.googleFile} is geen geldige JSON; Google-reviews overgeslagen.`); }
  }
  const items = [...manual, ...(google?.reviews ?? []).map((r) => ({ ...r, source: 'google' }))]
    .filter((r) => r.text && r.name);
  let summary = null;
  if (google?.rating && google?.count) {
    summary = { rating: google.rating, count: google.count, source: 'Google', url: config.reviews.googleUrl || google.url };
  } else if (manual.some((r) => r.rating)) {
    const rated = manual.filter((r) => r.rating);
    summary = { rating: rated.reduce((sum, r) => sum + Number(r.rating), 0) / rated.length, count: rated.length, source: '', url: '' };
  }
  if (summary) summary.label = summary.rating.toFixed(1).replace('.', ',');
  return { items, summary };
}

function sitemap(config, entries) {
  const urls = entries.map((e) => `  <url>\n    <loc>${escape(absolute(config, e.path))}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''}\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function rss(config, posts) {
  const items = posts.slice(0, 20).map((p) => `  <item>
    <title>${escape(p.title)}</title>
    <link>${escape(absolute(config, p.path))}</link>
    <guid>${escape(absolute(config, p.path))}</guid>
    <pubDate>${new Date(`${p.date}T09:00:00Z`).toUTCString()}</pubDate>
    <description>${escape(p.description)}</description>
  </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${escape(`${config.blog.title} — ${config.business.name}`)}</title>
  <link>${escape(absolute(config, '/blog/'))}</link>
  <description>${escape(config.blog.intro || config.business.description)}</description>
  <language>${config.site.lang}</language>
${items.join('\n')}
</channel>
</rss>
`;
}

function llmTxt(config, built) {
  const b = config.business;
  return `# ${b.name}

> ${b.description}

## Pagina's

${built.filter((p) => !p.noindex).map((p) => `- ${absolute(config, p.path)}${p.title ? ` : ${p.title}` : ' : startpagina'}`).join('\n')}

## Contact

- E-mail: ${b.email}
${b.phone ? `- Telefoon: ${b.phone}\n` : ''}${b.address?.street ? `- Adres: ${b.address.street}, ${b.address.postalCode} ${b.address.city}\n` : ''}`;
}

function headersFile(config) {
  const frames = config.videos.items.some((v) => v.type === 'youtube') ? ' https://www.youtube-nocookie.com' : '';
  const vimeo = config.videos.items.some((v) => v.type === 'vimeo') ? ' https://player.vimeo.com' : '';
  const turnstile = config.contact.form.turnstileSiteKey ? ' https://challenges.cloudflare.com' : '';
  const csp = [
    "default-src 'self'",
    `script-src 'self'${turnstile}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "media-src 'self'",
    `frame-src${frames}${vimeo}${turnstile || ''}` + (frames || vimeo || turnstile ? '' : " 'none'"),
    `connect-src 'self'${turnstile}`,
    "form-action 'self'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
  return `# Gegenereerd door de build (Cloudflare Pages). Niet handmatig aanpassen.
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: ${csp}

/assets/*
  Cache-Control: public, max-age=31536000, immutable

# Alleen het productiedomein is indexeerbaar, niet de *.pages.dev-previews.
https://:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
`;
}

// Controleert interne links (href="/...") tegen de gebouwde pagina's en bestanden.
function linkWarnings(built, outputs) {
  const known = new Set(outputs);
  const ids = new Map(built.map((p) => [p.path, new Set([...p.html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
  const warnings = [];
  for (const p of built) {
    for (const [, href, anchor] of p.html.matchAll(/href="(\/[^"#?]*)(?:\?[^"#]*)?(?:#([^"]*))?"/g)) {
      const clean = href.replace(/\/$/, '') || '/';
      if (!(clean === '/' || known.has(clean) || known.has(`${clean}/`) || known.has(href))) {
        warnings.push(`Link naar ${href} op ${p.path} wijst naar een pagina die niet bestaat.`);
      } else if (anchor) {
        const target = ids.get(clean === '/' ? '/' : `${clean}/`);
        if (target && !target.has(anchor)) warnings.push(`Link naar ${href}#${anchor} op ${p.path} wijst naar een sectie die niet (meer) op die pagina staat.`);
      }
    }
  }
  return [...new Set(warnings)];
}

export async function build({ root = ROOT, outDir = join(root, 'dist'), quiet = false } = {}) {
  const config = await loadConfig(root);
  const warnings = [...contrastWarnings(config.brand)];
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const pipeline = createImagePipeline({ root, outDir });

  // Merk: logo, favicon, sociale preview.
  const assets = {
    logo: config.brand.logo ? await pipeline.image(config.brand.logo) : null,
    icons: await pipeline.icons(config.brand.favicon || config.brand.logo),
    og: await pipeline.ogImage(config.seo.ogImage || config.home.hero.image),
  };

  const images = {
    hero: config.home.hero.image ? await pipeline.image(config.home.hero.image) : null,
    about: config.home.about.image ? await pipeline.image(config.home.about.image) : null,
  };

  for (const [key, part] of [['hero', config.home.hero], ['about', config.home.about]]) {
    if (config.home.sections.includes(key) && part.image && typeof part.imageAlt !== 'string') warnings.push(`home.${key}.imageAlt ontbreekt; beschrijf de foto, of zet "" als hij puur decoratief is.`);
  }

  // Fotogalerij: alle beelden in de galerijmap, alt/onderschrift uit gallery.items.
  const gallery = [];
  for (const file of await listFiles(join(root, config.gallery.folder), IMAGE_EXTENSIONS)) {
    const meta = config.gallery.items?.[file] ?? {};
    if (meta.hidden) continue;
    if (!meta.alt) warnings.push(`gallery.items["${file}"].alt ontbreekt; tijdelijk afgeleid van de bestandsnaam.`);
    gallery.push({ file, alt: meta.alt || humanize(file), caption: meta.caption || '', order: meta.order ?? 999, image: await pipeline.image(`${config.gallery.folder}/${file}`) });
  }
  gallery.sort((a, b) => a.order - b.order);

  const videos = [];
  for (const v of config.videos.items) {
    const item = { ...v, poster: v.poster ? await pipeline.image(v.poster) : null };
    if (v.type === 'file') {
      const ext = extname(v.src).toLowerCase();
      if (!VIDEO_TYPES[ext]) { warnings.push(`Video ${v.src}: gebruik .mp4 of .webm.`); continue; }
      item.mime = VIDEO_TYPES[ext];
      item.src = await pipeline.copy(v.src, `assets/video/${slugify(v.src.replace(/^media\//, '').replace(ext, ''))}${ext}`);
    }
    videos.push(item);
  }

  const { items: reviews, summary: reviewSummary } = await loadReviews(root, config, warnings);

  const posts = (await loadMarkdownDir(root, config.blog.folder, pipeline, warnings, 'post'))
    .map((p) => ({ ...p, path: `/blog/${p.slug}/` }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const extraPages = (await loadMarkdownDir(root, 'content/pages', pipeline, warnings, 'page'))
    .map((p) => ({ ...p, path: `/${p.slug}/` }));

  // CSS en JS: één stijlblad met gegenereerde tokens, één script.
  const fontFiles = [];
  for (const [i, f] of (config.brand.font?.files ?? []).entries()) {
    fontFiles.push(await pipeline.copy(f.src, `assets/fonts/${i}-${slugify(f.src.split('/').pop().replace(/\.woff2$/, ''))}.woff2`));
  }
  const cssSource = await readFile(join(root, 'src/assets/style.css'), 'utf8');
  const css = cssSource.replace(/\/\* tokens:start \*\/[\s\S]*?\/\* tokens:end \*\//,
    `/* tokens:start — gegenereerd uit site.config.json (brand) */\n${fontFaces(config.brand.font, fontFiles)}\n${designTokens(config.brand)}\n/* tokens:end */`);
  const js = await readFile(join(root, 'src/assets/site.js'), 'utf8');
  const version = createHash('sha256').update(css + js).digest('hex').slice(0, 10);

  const ctx = { config, assets, images, gallery, videos, reviews, reviewSummary, posts, version };

  const built = [pages.home(ctx)];
  if (gallery.length) built.push(pages.photos(ctx));
  if (videos.length) built.push(pages.videos(ctx));
  if (reviews.length) built.push(pages.reviews(ctx));
  if (posts.length) {
    built.push(pages.blogIndex(ctx));
    for (const post of posts) built.push({ ...pages.blogPost(ctx, post), lastmod: post.updated || post.date });
  }
  for (const entry of extraPages) built.push(pages.contentPage(ctx, entry));
  built.push(pages.contact(ctx), pages.thanks(ctx), pages.formError(ctx), pages.privacy(ctx), pages.notFound(ctx));

  // Twee pagina's op dezelfde URL zouden elkaar stil overschrijven.
  const seen = new Map();
  for (const p of built) {
    if (seen.has(p.path)) throw new Error(`Twee pagina's delen de URL ${p.path} ("${seen.get(p.path)}" en "${p.title}"). Geef een van beide een andere bestandsnaam of een eigen "slug" in de frontmatter.`);
    seen.set(p.path, p.title);
  }

  const write = async (rel, content) => {
    const target = join(outDir, rel);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
  };
  for (const p of built) await write(p.file ?? join(p.path, 'index.html'), p.html);
  await write('css/style.css', css);
  await write('js/site.js', js);
  const indexable = built.filter((p) => !p.noindex);
  await write('sitemap.xml', sitemap(config, indexable));
  await write('robots.txt', config.seo.noindex
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${config.site.url}/sitemap.xml\n`);
  await write('llm.txt', llmTxt(config, built));
  await write('_headers', headersFile(config));
  await write('_redirects', `${config.redirects.map((r) => `${r.from} ${r.to} ${r.status || 301}`).join('\n')}\n`);
  if (posts.length) await write('blog/feed.xml', rss(config, posts));

  const outputs = [...built.map((p) => p.path), '/privacy', '/sitemap.xml', '/robots.txt', '/llm.txt', '/blog/feed.xml',
    ...gallery.map((g) => g.image.largest), ...(await collectAssets(outDir))];
  warnings.push(...linkWarnings(built, outputs));
  const placeholders = findPlaceholders(config);

  if (!quiet) {
    console.log(`Gebouwd: ${built.length} pagina's, ${gallery.length} foto's, ${videos.length} video's, ${posts.length} blogposts, ${reviews.length} reviews -> ${outDir}`);
    if (placeholders.length) console.log(`Let op: ${placeholders.length} [placeholders] in site.config.json. Draai "npm run check" voor de lijst.`);
    for (const w of warnings) console.warn(`waarschuwing: ${w}`);
  }
  return { config, pages: built, warnings, placeholders, outDir };
}

async function collectAssets(outDir, base = '') {
  const out = [];
  for (const entry of await readdir(join(outDir, base), { withFileTypes: true })) {
    const rel = `${base}/${entry.name}`;
    if (entry.isDirectory()) out.push(...(await collectAssets(outDir, rel)));
    else out.push(rel);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build().catch((error) => {
    console.error(`Build mislukt: ${error.message}`);
    process.exit(1);
  });
}
