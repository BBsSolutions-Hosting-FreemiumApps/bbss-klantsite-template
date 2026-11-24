// Kleine HTML-helpers: alles wat via ${} in html`` komt wordt ge-escaped,
// behalve waarden die met raw() of een geneste html`` zijn gemaakt.

const RAW = Symbol('raw');

export function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function raw(value) {
  return { [RAW]: true, value: String(value ?? '') };
}

function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (typeof value === 'object' && value[RAW]) return value.value;
  return escape(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => { out += render(value) + strings[i + 1]; });
  return raw(out);
}

export function toString(value) {
  return render(value);
}

// JSON-LD veilig in een <script>-blok: '<' escapen voorkomt </script>-injectie.
export function jsonLd(data) {
  const json = JSON.stringify(data, null, 2).replaceAll('<', '\\u003c');
  return raw(`<script type="application/ld+json">\n${json}\n</script>`);
}

export function attrs(map) {
  return raw(Object.entries(map)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${escape(v)}"`))
    .join(''));
}
