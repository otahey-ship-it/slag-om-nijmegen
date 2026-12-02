# CLAUDE.md

Browser-RTS "De Slag om Nijmegen". Het spel heeft een isometrische stijl (zoals RTS-games van eind jaren '90); de intro is pixel-art met een filmische laag. Gepubliceerd via GitHub Pages vanaf de `main`-branch.

## Regels

- Geen build-stap en geen npm-dependencies: gewone ES-modules die direct in de browser draaien. Houd dat zo, zodat GitHub Pages blijft werken.
- Alle graphics worden in code getekend. Gebruik geen materiaal van bestaande games.
- Spellogica werkt in tiles (kaart 96x96, `TILE` = 16 logische pixels per tile in `game.js`). Alleen de weergave is isometrisch.
- Logisch scherm is 1440x900 (`js/layout.js`) en wordt geschaald naar het venster.
- `js/art.js` tekent de isometrische art (grond, bomen, gebouwen, units, iconen), `js/render.js` zet de wereld neer, `js/ui.js` is de interface.
- De intro (`js/intro.js`, pixel-art 480x300 met `js/sprites.js`) krijgt licht en effecten via `js/cinema.js`.
- Drie grondstoffen: hout, voedsel (bevolkingslimiet via boerderijen) en goud.
- Spelbalans hoort in `js/config.js`, ook de helden (`HEROES`), hun vaardigheden (`ABILITIES`), bonussen (`HERO_BONUS`) en het moment waarop vrienden te hulp komen (`FRIENDS`).
- Na de intro kiest de speler een held (`drawSelect` in `js/cinema.js`, `Game.chooseHero`). De andere vrienden komen tijdens het spel te hulp (`Game.friendArrives`).
- Teksten in het spel zijn Nederlands. Ridders praten soms Nijmeegs.

## Testen

Start een server met `python3 -m http.server 8000`. `window.__game` geeft in de console toegang tot de spelstatus (bijvoorbeeld `__game.update(0.05)` om tijd te simuleren).

## Plannen

Een campagne van zes missies (Wyler in nood, De Duivelsberg, De kerk van Zyfflich, Nacht over de Ooijpolder, De Waalbrug, Het beleg van Nijmegen) staat gepland. Het huidige spel is de finale-kaart als losse skirmish.
