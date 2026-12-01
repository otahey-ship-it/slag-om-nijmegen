# De Slag om Nijmegen

Een real-time strategy game in de stijl van de RTS-klassiekers uit 1995. Het jaar is 1247 en de orks van Gorbak Schedelbreker hebben Nijmegen ingenomen. Jij speelt heer Bommel de Beuker: bouw vanuit Wyler een leger op en verwoest de ork-burcht op het Valkhof.

**Spelen:** https://otahey-ship-it.github.io/slag-om-nijmegen/

Het spel begint met een geanimeerde intro in vijf scènes: Nijmegen in vlammen, Gorbak op het Valkhof, heer Bommel in zijn burcht in Wyler, het afscheid van de jonkvrouw, de kleine Loek en Kees de poes, en het leger dat bij zonsopgang klaarstaat. Overslaan kan met **Esc**.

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
- Alles wordt op 480x300 pixels getekend en pixel-perfect opgeschaald.
- Alle sprites zijn pixel-maps in code (`js/sprites.js`): een letter per kleur. Pas de letters aan om een sprite te veranderen.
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
| `js/render.js` | Tekenen van de wereld |
| `js/ui.js` | Paneel, minimap, knoppen en invoer |

## Lokaal draaien

ES-modules werken niet vanaf `file://`, dus start een kleine webserver in deze map:

```
python3 -m http.server 8000
```

en open http://localhost:8000.
