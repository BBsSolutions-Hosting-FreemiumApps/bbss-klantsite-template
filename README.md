# Klantsite-template (BBS)

Eén template voor alle klantwebsites. Een nieuwe klant betekent: de repo kopiëren, `site.config.json` invullen, foto's in `media/` zetten en deployen. De build maakt daar een snelle, statische site van met:

- **Conversie:** hero met waardepropositie, USP's en twee CTA's, een balk met kerncijfers, sterrenscore, een sticky belknop en offerteknop op mobiel, en een CTA onder elk artikel en elke galerij.
- **Leadformulier:** een POST naar `/api/lead` (Cloudflare Pages Function) → n8n → Data Table + Telegram + een e-mail aan de klant. Met honeypot, invultijdcontrole, optioneel Turnstile, een bedankpagina en een foutpagina met bel- en mailalternatief. Werkt ook zonder JavaScript.
- **Blog:** markdown met frontmatter, een overzichtspagina, detailpagina's, kruimelpad, "Lees ook" en een RSS-feed.
- **Fotogalerij:** een grid met lightbox (toetsenbord en swipen), lazy loading en automatisch WebP in drie formaten.
- **Video's:** YouTube en Vimeo als klik-om-te-laden (privacy en snelheid), of een eigen mp4/webm.
- **Reviews:** een grid op desktop en een swipe-carrousel op mobiel. Handmatig ingevoerd en/of via de Google Places API.
- **SEO:** title, description, canonical, Open Graph, LocalBusiness-, FAQPage-, BreadcrumbList- en BlogPosting-JSON-LD, sitemap, robots, llm.txt en noindex op previews.
- **Snel en toegankelijk:** geen framework of CDN, één CSS- en één JS-bestand, mobile-first, contrast automatisch op AA, en alles werkt zonder JavaScript.

Het template sluit aan op de bestaande BBS-stack. De HTML- en CSS-conventies (tokens, BEM, CrocoBuilder/Novamira-ready) komen uit **bbss-site-basis**, de hosting is **Cloudflare Pages** en de leads gaan naar **n8n**, net als in **bbss-devin-funnel-n8n**. Je hebt alleen Node 22 nodig.

## Nieuwe klant in 8 stappen

1. **Kopiëren.** Klik op GitHub op **Use this template** (zet de repo eenmalig op *Template repository* onder Settings) of kloon hem, en noem de nieuwe repo naar de klant, bijvoorbeeld `klant-bakkerij-jansen`.
   ```bash
   git clone git@github.com:BBsSolutions-Hosting-FreemiumApps/klant-bakkerij-jansen.git && cd klant-bakkerij-jansen
   npm install
   ```
2. **Config invullen.** Werk `site.config.json` van boven naar beneden af: bedrijfsgegevens, kleuren, teksten, navigatie, diensten, FAQ, reviews en formulierinstellingen. Je editor geeft autocomplete via `site.config.schema.json`.
3. **Foto's.** Zet de bestanden van de klant in `media/` (zie [Foto's en media](#fotos-en-media)) en geef elke galerijfoto een alt-tekst in `gallery.items`.
4. **Blog.** Vervang de voorbeeldposts in `content/blog/` of verwijder ze. Zonder posts verdwijnen de blogpagina en de blogsectie vanzelf.
5. **Bekijken.** Draai `npm run dev` en open http://localhost:4321. Het formulier werkt lokaal als droogtest: de lead verschijnt in de terminal.
6. **Controleren.** Draai `npm run check` tot er geen meldingen meer zijn (geen `[placeholders]` of ontbrekende alt-teksten, contrast in orde, interne links heel).
7. **Deployen op Cloudflare Pages.** Kies *Workers & Pages → Create → Pages → Connect to Git* en selecteer de repo.
   - Build command `npm run build`, output directory `dist`, omgevingsvariabele `NODE_VERSION=22`.
   - Zet onder *Settings → Variables and Secrets*: `N8N_WEBHOOK_URL` (secret), `N8N_WEBHOOK_TOKEN` (secret), `SITE_ID` (= `site.id`) en eventueel `LEAD_NOTIFY_EMAIL` (de klant krijgt dan elke lead per mail).
   - De map `functions/` wordt automatisch de route `/api/lead`. Elke branch of PR krijgt een eigen preview-URL; `_headers` houdt die uit Google.
8. **Domein en test.** Koppel het klantdomein, zet bij een relaunch de oude URL's als 301 in `redirects`, en verstuur één testlead met `[TEST]` in de naam.

## Mappen

```
site.config.json        ← alles wat per klant verschilt (één bestand)
content/blog/           ← blogposts (.md)
content/pages/          ← optionele extra pagina's (.md → /slug/)
media/                  ← logo, favicon, hero, galerij/, blog/, video/, fonts/
functions/api/lead.js   ← formulier → n8n (Cloudflare Pages Function)
n8n/klantsite-leads.json← n8n-workflow om te importeren (eenmalig, gedeeld)
src/                    ← template-code: build, HTML, CSS, JS (niet per klant wijzigen)
scripts/                ← dev-server, go-live-controle, Google-reviews
dist/                   ← gegenereerde site (niet in Git)
```

## Configuratie

| Onderdeel | Wat je instelt |
| --- | --- |
| `site` | `id` (gaat mee met elke lead), `url` (productiedomein zonder slash), taal |
| `business` | naam, schema.org-type (bijv. `Plumber`, `HairSalon`), contact, adres, openingstijden, KvK, btw, socials |
| `brand` | logo, favicon, kleuren (`primary`, `accent`, achtergronden, tekst), radius, eigen font |
| `seo` | deelafbeelding, `noindex` voor een site die nog niet live mag |
| `navigation`, `cta`, `stickyCta`, `notice` | menu, hoofdknop, mobiele sticky balk, mededelingsbalk |
| `home.sections` | welke secties, in welke volgorde: hero, trust, services, gallery, reviews, about, videos, blog, faq, cta, contact |
| `home.*` | teksten van hero, kerncijfers, diensten, over ons en CTA |
| `gallery`, `videos`, `reviews`, `faq`, `blog` | inhoud van de secties en hun pagina's |
| `contact` | teksten, voordelen, formulierinstellingen, bedankpagina, foutpagina |
| `privacy` | secties van de privacyverklaring (laat juridisch controleren) |
| `redirects` | oude URL's → nieuwe, als 301 |

Over kleuren: knoptekst (wit of donker), hover-tinten, linkkleur en randen worden berekend, zodat elke merkkleur leesbaar blijft. `npm run check` waarschuwt bij te weinig contrast.

## Foto's en media

| Bestand | Gebruik | Advies |
| --- | --- | --- |
| `media/logo.svg` (of .png) | header | SVG voorkeur, liggend |
| `media/favicon.svg` | favicon en apple-touch-icon | vierkant |
| `media/hero.jpg` | hoofdfoto | liggend, minimaal 1600 px breed |
| `media/over.jpg` | over ons | liggend |
| `media/og.jpg` | delen op WhatsApp en LinkedIn | wordt 1200x630 bijgesneden |
| `media/galerij/*.jpg` | fotogalerij | alles in de map wordt getoond, gesorteerd op naam |
| `media/blog/*.jpg` | omslag en beelden in posts | liggend 16:9 |
| `media/video/*.mp4` | eigen video's | H.264, met een poster |

Paden in de config zijn altijd relatief aan de repo-root (`media/...`). De build maakt van elke foto WebP in 480/960/1600 px met de juiste `srcset`, `width`/`height` en een inhoudshash in de naam. `/assets/*` mag daardoor een jaar gecachet worden. Verwerkte foto's worden in `.cache/` bewaard, zodat een herbouw snel blijft.

## Blogposts

Een bestand in `content/blog/`, bijvoorbeeld `2026-11-03-onderhoudstips.md`. De datum vooraan de bestandsnaam is optioneel; de URL wordt `/blog/onderhoudstips/`.

```markdown
---
title: "Vijf onderhoudstips voor de winter"
description: "Samenvatting van maximaal circa 155 tekens."
date: 2026-11-03
author: "Naam"
cover: media/blog/winter.jpg
coverAlt: "Beschrijving van de foto"
draft: false
---

Tekst in markdown. `## Tussenkop` wordt een h2.

![Beschrijving](media/blog/detail.jpg "Optioneel onderschrift")
```

Met `draft: true` wordt een post niet gepubliceerd. Onder elk artikel staan automatisch een contactblok en twee andere artikelen.

## Reviews en Google

Handmatige reviews staan in `reviews.items`. Wil je Google-reviews tonen, maak dan in Google Cloud een API-sleutel voor de *Places API (New)*, zoek het Place ID van de klant op en draai:

```bash
GOOGLE_PLACES_API_KEY=... GOOGLE_PLACE_ID=... npm run reviews:google
```

Dat schrijft de score, het aantal en maximaal vijf recente reviews (standaard vanaf 4 sterren) naar `content/google-reviews.json`. Commit dat bestand en ververs het af en toe. Google-reviews worden getoond met "via Google" en een link naar het Google-profiel. Er komt bewust geen `aggregateRating` in de JSON-LD, omdat Google geen sterren toont voor reviews die een bedrijf zelf publiceert.

## Leadformulier en n8n

```
Bezoeker ─POST /api/lead─▶ Cloudflare Pages Function ─JSON + X-Lead-Token─▶ n8n-webhook
   ▲                        honeypot, invultijd, validatie,                 ├─ Data Table (alle klanten, kolom site)
   └── 303 /bedankt/ ───────  optioneel Turnstile                           ├─ Telegram naar jou
       of /formulier-fout/                                                 └─ e-mail naar de klant (LEAD_NOTIFY_EMAIL)
```

**Eenmalig in n8n, voor alle klanten samen:**

1. Importeer `n8n/klantsite-leads.json`. De export is inactief en bevat geen credentials.
2. Bij **Lead POST**: kies een onvoorspelbaar pad en maak een *Header Auth*-credential met de naam `X-Lead-Token` en een lange willekeurige waarde. Dat is je `N8N_WEBHOOK_TOKEN`.
3. Bij **Bewaar lead**: maak een Data Table met de tekstkolommen `site`, `name`, `email`, `phone`, `service`, `message`, `page`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign` en `submitted_at`.
4. Bij **Stuur Telegram-bericht**: kies je Telegram-credential en vul je chat-ID in. Bij **Mail klant**: kies een SMTP-credential en een afzenderadres.
5. Test met de *Test URL*, publiceer, en zet de *Production URL* als `N8N_WEBHOOK_URL` in Cloudflare.

Elke klantsite gebruikt dezelfde webhook. `SITE_ID` per Cloudflare-project bepaalt bij welke klant een lead hoort (zonder `SITE_ID` is dat de hostnaam; een waarde uit het formulier wordt nooit vertrouwd), en `LEAD_NOTIFY_EMAIL` waar de mail heen gaat. De AI-scoring uit bbss-devin-funnel-n8n (Mistral Small) kun je na **Bevestig ontvangst** toevoegen; het antwoord aan de bezoeker wacht daar niet op.

UTM-parameters (`utm_source`, `utm_medium`, `utm_campaign`) en de pagina waarop het formulier is ingevuld gaan mee met de lead. Zo zie je welke campagne leads oplevert.

**Spam:** de honeypot en de invultijd houden de meeste bots tegen. Komt er toch spam door, zet dan Turnstile aan met `contact.form.turnstileSiteKey` in de config en `TURNSTILE_SECRET` in Cloudflare, en stel een rate-limitregel in op `/api/lead` (Cloudflare → Security → WAF).

## Go-live-checklist

1. `npm run check` geeft geen meldingen meer.
2. Alle variabelen staan in Cloudflare en er is een testlead aangekomen in de Data Table, in Telegram en bij de klant.
3. Het klantdomein is gekoppeld en `site.url` klopt.
4. De redirects van de oude site zijn getest.
5. De JSON-LD is gevalideerd met de [Rich Results Test](https://search.google.com/test/rich-results).
6. De privacyverklaring is ingevuld en gecontroleerd.
7. Zoek Console: domein toevoegen en `sitemap.xml` indienen.

## Template-updates naar klantsites

Verbeteringen aan `src/`, `functions/` of `scripts/` doe je in deze template-repo. In een klantrepo haal je ze zo op:

```bash
git remote add template git@github.com:BBsSolutions-Hosting-FreemiumApps/bbss-klantsite-template.git
git fetch template && git merge template/main
```

Conflicten kunnen alleen ontstaan in `site.config.json`, `content/` of `media/`. Houd daar altijd de klantversie.

## Werken met AI-assistenten

`AGENTS.md` bevat de regels en recepten voor alle AI-tools (Mistral Vibe, Cline, Claude Code, Copilot, Cursor, Devin). Cline leest ook `.clinerules`, Claude Code leest `CLAUDE.md` en Cursor leest `.cursor/rules/`; die bestanden verwijzen allemaal naar AGENTS.md. Begin een opdracht aan een assistent bijvoorbeeld zo:

> Lees AGENTS.md. Vul site.config.json voor [klant] met de gegevens uit intake.md; laat wat ontbreekt als [placeholder] staan en draai daarna npm run check.

## Ontwikkelen aan het template

- `npm test`: tests voor de build (één h1, geen inline styles, geldige JSON-LD, width/height op beelden, sitemap, noindex) en de lead-endpoint.
- `npm run dev`: preview met automatisch herbouwen.
- CI (GitHub Actions) draait de tests en de build bij elke push en PR. In klantrepo's draait ook `npm run check`.
