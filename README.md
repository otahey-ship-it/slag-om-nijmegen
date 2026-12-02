# De Slag om Nijmegen

Een real-time strategy game in de stijl van de RTS-klassiekers uit 1995. Het jaar is 1247 en de orks van Gorbak Schedelbreker hebben Nijmegen ingenomen. Jij speelt heer Bommel de Beuker: bouw vanuit Wyler een leger op en verwoest de ork-burcht op het Valkhof.

**Spelen:** https://otahey-ship-it.github.io/slag-om-nijmegen/

Het spel begint met een filmische intro: Nijmegen in vlammen, Gorbak op het Valkhof, heer Bommel in zijn burcht in Wyler, en daarna zijn vrienden die hem te hulp komen: heer Knekkenbreut uit de Ooijpolder, de Arend (spion in Nijmegen), Koen, de koene ridder uit Aalten, de professor uit Beuningen en Wilbo vanuit Dubai. Na het afscheid van de jonkvrouw, de kleine Loek en Kees de poes staan ze bij zonsopgang samen op het plein van Wyler. Overslaan kan met **Esc**.

## Besturing

| Actie | Hoe |
| --- | --- |
| Selecteren | Linksklik, of sleep een kader. Dubbelklik selecteert alle units van dat soort. |
| Bevelen | Rechtsklik: lopen, aanvallen, of (met een boer) goud of hout oogsten |
| Bouwen | Selecteer een boer, druk op **B**, kies een gebouw en klik op de kaart |
| Aanvallen naar een plek | **A** en dan een klik op de kaart |
| Groepen | **Ctrl+1..9** opslaan, **1..9** kiezen (twee keer drukken: camera erheen) |
| Camera | Pijltjestoetsen, muis aan de rand, of klik op de minimap |
| Overig | **F1** help, **P** pauze, **N** geluid aan/uit, **Esc** annuleren |

## De kaart

De kaart volgt de echte omgeving: Wyler in het zuidoosten, de beboste Duivelsberg en het Wylermeer in het midden, akkers in de polder, de Waal met één brug in het noorden en het ommuurde Nijmegen in het noordwesten. Op de Duivelsberg hebben de orks een uitkijkpost.

## Techniek

- Gewone JavaScript (ES-modules) en een HTML5-canvas: geen build-stap, geen dependencies.
- Het spel is isometrisch, met in code getekende gebouwen, bomen, units en zachte grondtexturen (`js/art.js`).
- De intro is pixel-art (`js/sprites.js`, `js/intro.js`) met een filmische laag van licht, gloed en deeltjes (`js/cinema.js`).
- Geluid en muziek worden live gesynthetiseerd met de Web Audio API (`js/audio.js`).
- De spelbalans (kosten, HP, schade, snelheid) staat in `js/config.js`.

| Bestand | Inhoud |
| --- | --- |
| `js/main.js` | Opstarten, game loop, titel- en eindscherm |
| `js/intro.js` | De intro: vijf geanimeerde scènes met verteltekst |
| `js/game.js` | Units, gebouwen, gevecht, grondstoffen, fog of war |
| `js/ai.js` | De ork-AI met aanvalsgolven |
| `js/map.js` | Kaartgeneratie en terrein |
| `js/path.js` | A*-pathfinding |
| `js/art.js` | Isometrische art: grond, bomen, gebouwen, units, iconen |
| `js/render.js` | Isometrische weergave van de wereld |
| `js/ui.js` | Bovenbalk, onderpaneel, minimap, knoppen en invoer |
| `js/cinema.js` | Filmische weergave van de intro en het titelscherm |

## Lokaal draaien

ES-modules werken niet vanaf `file://`, dus start een kleine webserver in deze map:

```
python3 -m http.server 8000
```

en open http://localhost:8000.
