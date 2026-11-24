// Beeldpijplijn: zet aangeleverde foto's om naar WebP in meerdere breedtes
// (srcset), met width/height tegen layout-verschuiving. Resultaten worden in
// .cache/img bewaard, zodat een herbouw alleen gewijzigde foto's verwerkt.

import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat, access } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import sharp from 'sharp';
import { slugify } from './text.mjs';

const RASTER = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);
export const IMAGE_EXTENSIONS = new Set([...RASTER, '.svg']);

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

export function createImagePipeline({ root, outDir, cacheDir = join(root, '.cache', 'img'), widths = [480, 960, 1600], quality = 78 }) {
  const jobs = new Map();

  // Beschrijvende naam plus korte inhoudshash: een vervangen foto krijgt een
  // nieuwe URL, dus /assets/* mag een jaar lang gecachet worden.
  const hashes = new Map();
  async function nameFor(source) {
    const rel = relative(join(root, 'media'), join(root, source));
    const base = slugify(rel.replace(extname(rel), '')) || 'beeld';
    if (!hashes.has(source)) hashes.set(source, createHash('sha256').update(await readFile(join(root, source))).digest('hex').slice(0, 8));
    return `${base}-${hashes.get(source)}`;
  }

  async function cached(source, key, make) {
    const file = join(cacheDir, key);
    const src = await stat(join(root, source));
    if (!(await exists(file)) || (await stat(file)).mtimeMs < src.mtimeMs) {
      await mkdir(dirname(file), { recursive: true });
      await make(file);
    }
    return file;
  }

  async function publish(file, publicPath) {
    const target = join(outDir, publicPath);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(file, target);
    return '/' + publicPath.split('\\').join('/');
  }

  async function run(source) {
    const abs = join(root, source);
    if (!(await exists(abs))) throw new Error(`Afbeelding niet gevonden: ${source}`);
    const ext = extname(source).toLowerCase();
    const name = await nameFor(source);
    const meta = await sharp(abs).metadata();
    if (ext === '.svg') {
      const src = await publish(abs, `assets/img/${name}.svg`);
      return { src, srcset: '', width: meta.width, height: meta.height, largest: src };
    }
    if (!RASTER.has(ext)) throw new Error(`Bestandstype ${ext} wordt niet ondersteund (${source}).`);
    // EXIF-rotatie: reken met de afmetingen zoals de foto getoond wordt.
    const shownWidth = meta.autoOrient?.width ?? meta.width;
    const shownHeight = meta.autoOrient?.height ?? meta.height;
    const steps = widths.filter((w) => w < shownWidth);
    steps.push(Math.min(shownWidth, widths.at(-1)));
    const variants = [];
    for (const width of [...new Set(steps)]) {
      const file = await cached(source, `${name}-${width}.webp`, (out) =>
        sharp(abs).rotate().resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(out));
      variants.push({ width, src: await publish(file, `assets/img/${name}-${width}.webp`) });
    }
    const largest = variants.at(-1);
    const height = Math.round(shownHeight * (largest.width / shownWidth));
    const middle = variants.find((v) => v.width >= 960) ?? largest;
    return {
      src: middle.src,
      srcset: variants.map((v) => `${v.src} ${v.width}w`).join(', '),
      width: largest.width,
      height,
      largest: largest.src,
    };
  }

  async function image(source) {
    if (!source) return null;
    if (!jobs.has(source)) jobs.set(source, run(source));
    return jobs.get(source);
  }

  // Sociale preview: altijd 1200x630 JPEG.
  async function ogImage(source) {
    if (!source) return null;
    const name = await nameFor(source);
    const file = await cached(source, `og-${name}.jpg`, (out) =>
      sharp(join(root, source)).rotate().resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toFile(out));
    return publish(file, `assets/og-${name}.jpg`);
  }

  // Favicon-set uit één SVG of PNG: favicon.svg (indien SVG), 32px PNG en apple-touch-icon.
  async function icons(source) {
    if (!source) return null;
    const abs = join(root, source);
    const out = {};
    if (extname(source).toLowerCase() === '.svg') out.svg = await publish(abs, 'favicon.svg');
    const png32 = await cached(source, 'favicon-32.png', (f) => sharp(abs).resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(f));
    const apple = await cached(source, 'apple-touch-icon.png', (f) => sharp(abs).resize(180, 180, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).png().toFile(f));
    out.png = await publish(png32, 'favicon-32.png');
    out.apple = await publish(apple, 'apple-touch-icon.png');
    return out;
  }

  // Kopieert een bestand (video, font) met inhoudshash in de naam.
  async function copy(source, publicPath) {
    const hash = createHash('sha256').update(await readFile(join(root, source))).digest('hex').slice(0, 8);
    const ext = extname(publicPath);
    return publish(join(root, source), `${publicPath.slice(0, -ext.length)}-${hash}${ext}`);
  }

  return { image, ogImage, icons, copy };
}
