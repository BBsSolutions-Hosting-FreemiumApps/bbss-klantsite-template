# CLAUDE.md

Lees en volg `AGENTS.md`: dat is de enige bron van waarheid voor deze repo. Kort samengevat:

- Klantwerk gebeurt alleen in `site.config.json`, `content/` en `media/`. Bewerk nooit `dist/`.
- Verzin geen bedrijfsinhoud; wat ontbreekt blijft een `[placeholder]`.
- Na een codewijziging: `npm test` en `npm run build`. Vóór livegang: `npm run check`.
