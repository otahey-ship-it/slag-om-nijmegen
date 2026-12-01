# CLAUDE.md

Browser-RTS "De Slag om Nijmegen" in 1995-stijl (tussen Warcraft 1 en 2 in). Gepubliceerd via GitHub Pages vanaf de `main`-branch.

## Regels

- Geen build-stap en geen npm-dependencies: gewone ES-modules die direct in de browser draaien. Houd dat zo, zodat GitHub Pages blijft werken.
- Alle graphics zijn eigen pixel-art in code. Gebruik geen materiaal van Blizzard of andere bestaande games.
- Interne resolutie 480x300, tiles van 16 px, kaart van 96x96 tiles. Teken nooit met anti-aliasing of sub-pixels.
- Spelbalans hoort in `js/config.js`, kleuren in de paletten bovenaan `js/sprites.js` en `js/map.js`.
- Teksten in het spel zijn Nederlands. Ridders praten soms Nijmeegs.

## Testen

Start een server met `python3 -m http.server 8000`. `window.__game` geeft in de console toegang tot de spelstatus (bijvoorbeeld `__game.update(0.05)` om tijd te simuleren).

## Plannen

Een campagne van zes missies (Wyler in nood, De Duivelsberg, De kerk van Zyfflich, Nacht over de Ooijpolder, De Waalbrug, Het beleg van Nijmegen) staat gepland. Het huidige spel is de finale-kaart als losse skirmish.
