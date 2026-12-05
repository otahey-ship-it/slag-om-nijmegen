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
- In missie 6 kiest de speler een held (`drawSelect` in `js/cinema.js`, `Game.chooseHero`). De andere vrienden komen tijdens het spel te hulp (`Game.friendArrives`).
- Teksten in het spel zijn Nederlands. Ridders praten soms Nijmeegs.

## Testen

Start een server met `python3 -m http.server 8000`. `window.__game` geeft in de console toegang tot de spelstatus (bijvoorbeeld `__game.update(0.05)` om tijd te simuleren).

## Campagne

Zes missies staan in `js/missions.js` (`MISSIONS`). Een missie met `script` krijgt een eigen scriptklasse die de ork-AI vervangt: `setup(g)`, `update(dt)`, `objectives`, `checkEnd(g)`, `status`, plus `bounds` (speelbaar gebied, camera en fog blijven daarbinnen) en `tech` (welke gebouwen en units mogen). Missie 1 is `WylerScript`; missie 2 t/m 5 erven van de basisklasse `Script` (golven, verdediging, `place`, `later`, `focus`). Missie 6 is de grote kaart als vrije slag met heldenkeuze. Missies gaan op volgorde open (`isOpen`). Vriendenmissies staan in `SIDE` (met `side`, `friend`, `after`, `kicker`, `lose`), gaan open als `after` gewonnen is en verschijnen als ronde knoppen onder de missielijst. Gewonnen vriendenmissies gaan als `sideDone` naar `new Game` (beloning in missie 6). `ALL_MISSIONS` = beide lijsten (voor laden). Wilbo: `KaravaanScript` (karavaan met `ROUTE`, hinderlagen per routepunt in `AMBUSH`, balans in `KARAVAAN`). Knekkenbreut: `SchoenendiefScript` (schuilplekken `HIDE`, schoenen `SHOES` als neutrale units, bewakers met `post`, balans in `SCHOENENDIEF`). Een unit met `sneak` is onzichtbaar en niet aan te vallen (Sluipvoet op de vlucht, de Arend zolang hij onopgemerkt is); `holdFire` + `sneak` valt niet vanzelf aan. Koen: `BandScript` (blijdes in `BATTERIES`, veroveren = vervangen door een eigen `catapult`, balans in `BAND`). Wizard: `ProefScript` (vuurschalen `BOWLS` met `rune`/`lit`, raadsel `RIDDLE`, het script krijgt vuurballen via `onSpell`, balans in `PROEF`). Een doel met `hint: true` is een regel zonder vinkje. `u.title` en `u.look` overschrijven naam en sprite van één unit; `Script.ent(id)` vindt units én gebouwen. De Arend: `SchaduwScript` (posities in `NM`, opmerken/alarm/rookbom in de script, balans in `SCHADUW`). Een unit kan met `abilityId` een andere vaardigheid krijgen dan in `UNITS` (lees via `u.abilityKey`); een script kan `attackMul(u, t)` hebben (sluipsteek) en `smoke(u)` (rookbom). Bommen kunnen eigen `radius`/`dmg`/`big` hebben. Units met `lantern` geven licht in het donker, vuurkorven met `doused` niet meer. Een script kan `camStart` hebben voor de camera bij de start. Balans per missie staat in `MISSION1` t/m `MISSION5` in `js/config.js`. De keuze bij de Waalbrug wordt bewaard (`saveChoice`) en gaat als `bridge` naar de Game van missie 6.

Missie-effecten op `Game`: `darkness` en `sightMul` (nacht), `orcDmgMul`/`wolfDmgMul`, `bombs` (kruitvaten), `choice` (keuzevenster, pauzeert het spel), `camGoal` (camera), `mapDirty` (grond opnieuw tekenen). Een script kan `hill(x, y)` + `hillBonus` hebben voor extra bereik op de heuvel. Neutrale units (zoals Anselm voor zijn bevrijding) doen niets.

Eindbazen: units met `boss: [...]` in `UNITS` (aanvallen in `BOSS` in config, uitgevoerd in `Game.bossAct`): `stomp`, `warcry`, `howl`, `chain`, `heal`, `fire` (steekt gebouwen in brand), `call` (versterking bij een HP-grens). `scale` maakt een unit groter, `big` markeert grote doelen voor de hellebaardier (`vsBig`), `pierce` negeert pantser, `onlyBuildings` (stormram) valt alleen gebouwen aan.

Upgrades: de smederij (`blacksmith`) onderzoekt `UPGRADES` (`melee`, `armor`, `ranged`; 2 niveaus) via `Game.research`. Niveaus staan in `game.upgrades[team]`, bonussen gaan via `armorOf`/`dmgOf`. Voor `UPGRADE_LOOK`-units kiest `Unit.sprite` een variant `kind~{pantser}{wapen}`; die varianten tekent `buildUnits` in `art.js`.

Graphics in `render.js`: wuivende bomen, golvend water, wolkenschaduwen (`drawClouds`), sfeer per missie (`ATMOS` in config: tint, vignet, mist, as/vonken; `drawAtmo`), vogels, warme ramen en flakkerend vuur in de nacht. Trage computers: `lowFx` zet mist, wolken en vogels uit. Zoomen (muiswiel, + en -; grenzen in `ZOOM`): de wereld wordt getekend in wereldbeeld-coördinaten (`toScreen`) en geschaald met `rend.zoom`; `toView` geeft de echte schermplek, `unzoom` rekent een muispositie terug, `toTile` houdt al rekening met zoom. Interface, sfeerlaag en sleepkader staan buiten de zoom. Impact (`IMPACT` in config): `g.quake(amt, x, y)` voor schermschudden (niet bewaard), `g.dust(...)` voor stofwolken, vonken bij melee op pantser of gebouwen, snelle ruiters werpen stof op, gebouwen storten in (decal `collapse`, daarna puin) en worden zwartgeblakerd onder de helft HP. Animatie: rugaanzicht voor voetvolk (`BACK_KINDS`, lui gemaakt via `makeBack`), meeveren, ademen, uitval bij een aanval, wit oplichten bij een treffer (`u.hurtT`), omvallen bij sneuvelen (lijk-decals met `sprite`/`dir`). Eigen units achter iets: silhouet (`occluded`/`drawXray`).

Muziek (`js/audio.js`): live gesynthetiseerd. Stemmingen via `sound.setMood` met een korte overgang: `intro` (oude engine, titel en kaart), `lounge` (burcht: `bossa` en `lofi` om de beurt), `mars` (missies, ook als `battle`), `boss` (`taiko`, zodra een eindbaas `announced` is) en `sneak` (`sluip`). Een missiescript kan met `get musicMood()` zelf kiezen (Arend, Ooijpolder). De stukken staan in `SONGS`, de stemmingen en volumes in `LIST`.

Burcht (`js/burcht.js`): na de intro, van bovenaf, met minispellen (Coffee, GoldCount, Armory, Gym) en de tuinkamer. Wat je verdient gaat via `addBuff` in de voortgang en wordt bij de echte start van een missie opgehaald (`takeBuffs` → `Game.applyBuffs`). Moeilijkheid (`DIFFICULTY`), Kees (`KEES`, `ITEMS`) en het wapen (`WEAPONS`) staan in config en gaan als opties naar `new Game`.

Flow: titel → intro → burcht → campagnekaart (`drawCampaign`) → briefing (`drawBriefing`) → spel (bij missie 6 eerst heldenkeuze) → eindscherm → terug naar de kaart. Voortgang staat in localStorage (`loadProgress`, `saveWin`).

Opslaan (`js/save.js`): units, gebouwen, AI/missiescript en kaartdata gaan als JSON in localStorage; verwijzingen tussen units en gebouwen worden `{ $e: id }`. Bewaar in een missiescript dus alleen data (geplande gebeurtenissen als methodenaam via `later(sec, 'methode')`, geen closures). Nieuwe velden op `Game` die bewaard moeten blijven, horen in `GAME_FIELDS` of `GAME_REFS`.
