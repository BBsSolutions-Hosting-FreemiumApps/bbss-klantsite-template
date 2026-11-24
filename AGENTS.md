# AGENTS.md — werkafspraken voor AI-assistenten

Dit bestand is de bron van waarheid voor alle AI-tools die aan deze repo werken: Mistral Vibe, Cline, Claude Code, GitHub Copilot, Cursor en Devin. CLAUDE.md, .clinerules, .github/copilot-instructions.md en .cursor/rules/ verwijzen hiernaar. Pas regels dus alleen hier aan.

## De gouden regel

**Klantwerk = alleen `site.config.json`, `content/` en `media/`.** Daarmee pas je de hele site aan. `src/` is de gedeelde template-code: wijzig die alleen voor een verbetering die voor álle klanten geldt, en doe dat in de template-repo (bbss-klantsite-template), niet in een klantrepo. Bewerk nooit `dist/`: de build overschrijft die map.

## Mappen

| Pad | Wat | Wie wijzigt |
| --- | --- | --- |
| `site.config.json` | Alle klantgegevens, kleuren, teksten, navigatie, secties, galerij-alt-teksten, video's, reviews, FAQ, formulier | per klant |
| `site.config.schema.json` | Schema voor autocomplete en validatie in de editor | template |
| `content/blog/*.md` | Blogposts (frontmatter + markdown) | per klant |
| `content/pages/*.md` | Optionele extra pagina's, bijv. `werkwijze.md` → /werkwijze/ | per klant |
| `content/google-reviews.json` | Gegenereerd door `npm run reviews:google` | script |
| `media/` | Foto's, logo, favicon, video's en fonts van de klant | per klant |
| `src/build.mjs` | Build: config + content + media → `dist/` | template |
| `src/render/` | HTML van pagina's en secties | template |
| `src/assets/style.css` | Het ene stijlblad (tokens worden uit de config gegenereerd) | template |
| `src/assets/site.js` | Progressieve verbeteringen (lightbox, video, formulier) | template |
| `functions/api/lead.js` | Cloudflare Pages Function: formulier → n8n | template |
| `n8n/klantsite-leads.json` | Export van de gedeelde n8n-leadworkflow | template |
| `scripts/` | dev-server, go-live-controle, Google-reviews | template |

## Commando's

- `npm run dev`: bouwt de site en start een preview op http://localhost:4321, met een droogtest van het formulier. Wijzigingen in de config, content of media bouwen de site automatisch opnieuw.
- `npm run build`: bouwt `dist/`.
- `npm test`: unit- en buildtests. Draai ze na elke codewijziging.
- `npm run check`: go-live-controle. Faalt op [placeholders], ontbrekende alt-teksten, contrastproblemen en kapotte interne links.

## Inhoud

- **Verzin géén bedrijfsinhoud.** Ontbrekende gegevens, teksten, reviews, cijfers, FAQ-antwoorden of keurmerken blijven `[placeholder]` tot de opdrachtgever ze aanlevert. Reviews en kerncijfers moeten echt en controleerbaar zijn.
- Eén placeholder-notatie: alles tussen `[ ]`. Vóór go-live geeft `npm run check` geen meldingen meer.
- Teksten in gewone taal; geen beloftes over resultaten, levertijden of reactietermijnen die de klant niet zelf heeft aangeleverd.
- Secties op de homepage staan expliciet in `home.sections`; volgorde = volgorde op de pagina. `hero` staat altijd eerst (daar zit de h1). Een sectie zonder inhoud verdwijnt vanzelf.

## Foto's en video's

- Lever foto's aan als JPG/PNG/WebP in `media/`; de build maakt WebP in 480/960/1600 px met srcset, width/height en een inhoudshash in de bestandsnaam. Zelf verkleinen hoeft niet, maar houd originelen onder circa 4000 px.
- Galerij: elk beeld in `media/galerij/` verschijnt automatisch, op bestandsnaam gesorteerd. Geef in `gallery.items["bestand.jpg"]` altijd een `alt` die beschrijft wat er te zien is (`order`, `caption` en `hidden` zijn optioneel).
- Decoratieve beelden krijgen `alt: ""`. Alleen de hero laadt met `fetchpriority="high"`; de rest laadt lazy.
- Video's: YouTube en Vimeo zijn klik-om-te-laden (eerst poster + gewone link, de iframe pas na een klik, YouTube via youtube-nocookie). Eigen video's zijn .mp4/.webm in `media/video/` met `type: "file"` en een poster.

## Formulier en leads

- Het formulier post zonder JavaScript naar `/api/lead` (`functions/api/lead.js`). Die controleert de honeypot (`website`), de invultijd en de velden, stuurt de lead naar `N8N_WEBHOOK_URL` met de header `X-Lead-Token`, en stuurt de bezoeker naar `/bedankt/` (noindex) of `/formulier-fout/` (noindex, met bel- en mailalternatief).
- De webhook-URL en het token staan alleen in de Cloudflare-omgevingsvariabelen, nooit in de config, HTML of Git.
- Spamfilter: honeypot plus invultijd; optioneel Cloudflare Turnstile (`contact.form.turnstileSiteKey` + `TURNSTILE_SECRET`). Geen reCAPTCHA (cookies en een CDN-afhankelijkheid).
- Elk veld heeft een label met `for`, browservalidatie en BEM-classes `.form__field`, `.form__label`, `.form__input`, `.form__error`. Bij de verzendknop staat de privacyzin met een link naar /privacy/.
- Wijzig je de leadvelden, pas dan alle drie de plekken aan: `leadForm()` in `src/render/sections.mjs`, `LIMITS` in `functions/api/lead.js` en de nodes **Valideer lead** en **Bewaar lead** in `n8n/klantsite-leads.json`.

## HTML- en CSS-code-basis (CrocoBuilder-ready, gelijk aan bbss-site-basis)

1. Semantische HTML5: section, header, nav, article, footer. Per sectie precies één `.container`, met daarbinnen alleen een extra grid- of flex-div waar de layout dat vereist (`.cards`, `.gallery`, `.reviews`, `.faq`).
2. Eén stijlblad: `src/assets/style.css`. Het `:root`-blok tussen `tokens:start` en `tokens:end` wordt gegenereerd uit `brand` in de config, inclusief tekst-op-kleur (`--color-on-*`), linkkleur en randkleuren met voldoende contrast. Kleuren pas je dus in de config aan, niet in de CSS.
3. BEM-classes (`blok__element--modifier`). Geen Tailwind, geen inline styles, geen CDN-fonts of -scripts. Iconen zijn inline SVG met `aria-hidden="true"` (`src/render/icons.mjs`).
4. Elke sectie krijgt een anker-id en een `data-section`-label. Vaste labels: hero, trust, services, gallery, videos, reviews, about, posts, faq, cta, contact, page-header, text. Nieuwe labels komen eerst hier.
5. Precies één h1 per pagina (hero of `.page-header`). Daaronder volgen de niveaus de structuur: sectietitel h2, kaarttitel h3. In markdown wordt `#` automatisch h2.
6. Header en footer komen uit één functie (`src/render/layout.mjs`) en zijn dus op elke pagina gelijk. De actieve link krijgt `aria-current="page"`.
7. Kerninhoud staat statisch in de HTML en is zonder JavaScript volledig bruikbaar. `site.js` voegt alleen extra's toe.
8. Toegankelijkheid: skip-link naar `#main`, zichtbare focus, `prefers-reduced-motion` wordt gerespecteerd, contrast minimaal 4.5:1 voor tekst, geen horizontale scrollbalk op 360 px.

## SEO

- Per pagina worden title (`[Pagina] — [Bedrijfsnaam]`), description, een absolute canonical, Open Graph (1200x630), twitter:card en favicons gegenereerd.
- JSON-LD: LocalBusiness (home en contact), FAQPage (home), BreadcrumbList (subpagina's) en BlogPosting (artikelen). Bewust geen `aggregateRating`: Google toont geen sterren voor reviews die een bedrijf over zichzelf publiceert.
- `sitemap.xml`, `robots.txt`, `llm.txt`, `blog/feed.xml`, `_headers` (beveiliging, cache, noindex op *.pages.dev) en `_redirects` worden gegenereerd. Oude URL's bij een relaunch gaan als 301 in `redirects` in de config.

## Werkwijze

- Eén klus = één branch; merge pas na controle.
- Eerst een korte audit (alleen rapporteren), daarna pas een fix met een diff per wijziging. Niets pushen zonder akkoord.
- Nooit twee AI-tools tegelijk op dezelfde repo.
- Na een codewijziging altijd `npm test` en `npm run build`. Vóór livegang `npm run check`.

## Recepten

- **Nieuwe klant invullen:** werk `site.config.json` van boven naar beneden af, zet de foto's in `media/`, vul `gallery.items` met alt-teksten, vervang of verwijder de voorbeeldposts in `content/blog/` en draai `npm run check` tot er geen meldingen meer zijn.
- **Sectie weglaten of verplaatsen:** pas `home.sections` aan.
- **Extra pagina:** maak `content/pages/<slug>.md` met frontmatter `title`, `description` en `intro` en zet een link in `navigation`.
- **Eigen font:** zet het woff2-bestand in `media/fonts/` en vul `brand.font` met `name`, `family` (bijv. `"Merk", system-ui, sans-serif`) en `files: [{ "src": "media/fonts/merk.woff2", "weight": "400" }]`. Maximaal twee families.
- **Nieuw sectietype (template):** voeg een functie toe in `src/render/sections.mjs`, registreer die in `HOME_SECTIONS` (`src/render/pages.mjs`) en in `SECTIONS` (`src/lib/config.mjs`), voeg de stijl toe aan `style.css`, het label hierboven en het enum in `site.config.schema.json`, en schrijf een test.
