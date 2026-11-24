// Blogposts: markdown met een eenvoudige frontmatter (key: value).

import { Marked } from 'marked';
import { escape } from './html.mjs';

function parseValue(value) {
  const v = value.trim();
  if (v === 'true' || v === 'false') return v === 'true';
  if (/^\[.*\]$/.test(v) && !/^\[[^,\]]*\]$/.test(v)) {
    return v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }
  return v.replace(/^"(.*)"$/s, '$1').replace(/^'(.*)'$/s, '$1');
}

export function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  const data = {};
  let listKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && listKey) { data[listKey].push(parseValue(item[1])); continue; }
    const pair = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!pair) continue;
    const [, key, value] = pair;
    if (value.trim() === '') { data[key] = []; listKey = key; } else { data[key] = parseValue(value); listKey = null; }
  }
  return { data, body: source.slice(match[0].length) };
}

export function imageRefs(body) {
  const refs = [];
  new Marked().walkTokens(new Marked().lexer(body), (token) => {
    if (token.type === 'image' && /^\/?media\//.test(token.href)) refs.push(token.href.replace(/^\//, ''));
  });
  return refs;
}

// images: Map van media-pad -> resultaat van de beeldpijplijn.
export function renderMarkdown(body, images = new Map()) {
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }) {
        const level = Math.max(2, depth);
        return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      image({ href, title, text }) {
        const img = images.get(href.replace(/^\//, ''));
        if (!img) return `<img src="${escape(href)}" alt="${escape(text)}" loading="lazy">`;
        const tag = `<img src="${img.src}"${img.srcset ? ` srcset="${img.srcset}" sizes="(min-width: 48rem) 45rem, 100vw"` : ''} width="${img.width}" height="${img.height}" alt="${escape(text)}" loading="lazy" decoding="async">`;
        return title ? `<figure class="post__figure">${tag}<figcaption>${escape(title)}</figcaption></figure>` : tag;
      },
    },
  });
  return marked.parse(body);
}

export function plainText(markdownBody) {
  return markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
