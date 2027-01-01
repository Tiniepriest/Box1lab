# Jaarlijkse update

Twee keer per jaar veranderen de cijfers: rond **Prinsjesdag** (september, voorlopige bedragen voor volgend jaar) en in **januari** (definitieve bedragen). Voor deze update hoef je niet te kunnen programmeren.

## Stappen

### 0. Voorlopig jaar (na Prinsjesdag)

Na Prinsjesdag liggen de plannen voor het nieuwe jaar er, maar nog niet alle bedragen. Je kunt dan al een parameterbestand maken met `status: voorlopig` en een `toelichting` (zie `data/parameters/2027.yaml` als voorbeeld). Vul in wat officieel bekend is (Belastingplan, memorie van toelichting, nota's van wijziging, de begrotingen, wetteksten met een "toekomstige tekst" op wetten.overheid.nl). Heeft een bedrag een wettelijke indexatieregel met een bekende factor, raam het dan en begin de bron met `Raming:` plus de berekening (D-065). Laat de rest op het oude bedrag staan met `TODO: bron nodig` in de bron.

Vaste regels voor de ramingen:

| Bedrag                                          | Raming                                                                        | Officieel                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------- |
| Drempelinkomen toeslagen                        | 108% × 12 × referentiemaandloon per 1 januari (regeling minimumloon, oktober) | al in oktober              |
| Standaardpremie, nominale premie, Zvw-bijdrage  | Rijksbegroting VWS, tabel "Premieoverzicht Zvw"                               | november                   |
| Huurtoeslag, kindgebonden budget, kinderbijslag | × tabelcorrectiefactor (memorie van toelichting Belastingplan)                | eind november tot december |
| AOW, bijstand                                   | bedrag per 1 juli + stijging referentiemaandloon per 1 januari                | december                   |
| Vermogensgrens bijstand                         | grens van dit jaar (wordt per 1 januari geïndexeerd)                          | december                   |
| Huurgrens jongeren (huurtoeslag)                | × tabelcorrectiefactor, net als de huurgrens                                  | eind november              |

Begin december staan de meeste belastingbedragen al op de site van de Belastingdienst, in de "Fiscale informatie" van het nieuwe jaar (`https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin<jaar>/...`): hoofdstuk 21 (heffingskortingen), 10 (eigen woning, met het forfait en de Wet Hillen) en 13 (box 3). De huurtoeslagparameters staan op volkshuisvestingnederland.nl; de standaardpremie en de bijdrage Zvw in de Staatscourant. Let op (D-103): een hogere inflatiecorrectie in een nota van wijziging hoeft niet voor alle bedragen te gelden, en de huurtoeslaggrenzen stijgen met inflatie of huurontwikkeling, niet altijd met de tabelcorrectiefactor. Controleer of een tabel aansluit; ook een officiële pagina kan een typefout hebben.

`npm run valideer` toont alle ramingen, zodat je ze kunt vervangen als de officiële bedragen er zijn. De site laat dan "Wat verandert er?" zien, met een duidelijke melding dat het voorlopig is en welke bedragen nog ontbreken: op de pagina van de verkiezing of het Belastingplan als stap 1 als die pagina dat jaar als basispad heeft, anders op Jouw situatie (D-064). Kalibratie en bevolking hoeven dan nog niet.

Zijn alle bedragen definitief, werk dan het bestand af volgens de stappen hieronder, zet `status: definitief` en haal de `toelichting` weg.

### 1. Nieuw parameterbestand

Kopieer het bestand van het vorige jaar:

```
data/parameters/2026.yaml  →  data/parameters/2027.yaml
```

Pas bovenaan `jaar: 2027` aan. Loop daarna elke sectie langs en vul de nieuwe bedragen in. Werk bij elke sectie ook de `bron` bij (een link naar de Belastingdienst, rijksoverheid.nl, CBS of CPB). Vergeet `loon.modaal` niet: het bruto modaal inkomen uit de kerngegevens van de nieuwste MEV of het CEP van het CPB; het voorbeeldhuishouden op de site verdient dat. Zet hetzelfde bedrag bij "Alleenstaand, modaal" in `data/voorbeelden/huishoudens.yaml`. Ook makkelijk te vergeten (D-088): `box1.premieVolksverzekeringen` (de premies in het tarief van de eerste schijf), `ondernemers.aftrekMaxTarief` en `eigenWoning.aftrekMaxTarief` (allebei het tarief van de tweede schijf), `heffingskortingen.aowGrondslag` (`tarief` gelijk aan het tarief van de eerste schijf, `aowVerlaging` gelijk aan `box1.aowVerlagingEersteSchijf`, D-118), het AOW-vakantiegeld per halfjaar, `bijstand.vermogensgrens` en `toeslagen.huurtoeslag.jongeren`.

De armoedegrens (`armoede`, D-098): neem de nieuwste tabellen A1 en A2 uit de publicatie "Leven in armoede" van het CBS (bijlage A) over in `typen`, en zet `peiljaar` op het jaar van die tabellen. Zet in `indexatie` één prijsstijging per jaar daarna, tot en met het nieuwe jaar: de alternatieve cpi voor koopkracht- en armoedecijfers uit de kerngegevens van de nieuwste MEV of het CEP. `eigenRisicoMld` is de opbrengst van het verplicht eigen risico uit de begroting van VWS (ontvangsten Zvw).

De pensioenrekening (`lijfrente`, D-099): de aftoppingsgrens en de in te bouwen AOW-franchise van artikel 3.127 Wet IB 2001. De Belastingdienst zet ze rond de jaarwisseling in het "Overzicht cijfers levensverzekeringen"; het percentage (30%) verandert alleen bij een wetswijziging.

Let op de schrijfwijze, die bovenaan het bestand staat:

| Officieel                    | In het bestand                                   |
| ---------------------------- | ------------------------------------------------ |
| 35,75%                       | `35.75`                                          |
| € 3.115                      | `3115`                                           |
| afbouw 6,398% vanaf € 29.736 | `{ vanaf: 29736, bedrag: 3115, tarief: -6.398 }` |

Weet je een bedrag niet zeker? Laat de oude waarde staan en zet in de `bron`: `TODO: bron nodig`. `npm run valideer` toont dan een waarschuwing, zodat het niet vergeten wordt.

### 2. Kalibratiedoelen

Kopieer `data/kalibratie/<jaar>.yaml` en `data/populatie/spec-<jaar>.yaml` naar het nieuwe jaar en werk de doelen bij. Elke sectie noemt haar bron:

| Doel                                                     | Waar te vinden                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------- |
| Huishoudens per samenstelling en leeftijd                | CBS StatLine 71486ned (1 januari van het jaar)                    |
| Koop, corporatie, particuliere huur                      | CBS StatLine 82900NED                                             |
| Decielgrenzen besteedbaar inkomen                        | CBS StatLine 83934NED (nieuwste jaar)                             |
| Huurwaarde eigen woning, hypotheekrente, belasting       | CBS StatLine 84493NED (nieuwste jaar)                             |
| Pensioenpremie werknemers, winst zelfstandigen           | CBS StatLine 84493NED, posten 11.4.1.1 en 2.1                     |
| Indexatie naar het modeljaar                             | CPB, kerngegevenstabel van de nieuwste MEV (cao-loon marktsector) |
| Werkgeverslasten bij de topinkomens                      | CPB, bijlage Belasting- en premietarieven van de nieuwste MEV     |
| Ontvangers en uitgaven per toeslag                       | Dienst Toeslagen, Aantallen en bedragen (overtoeslagen.nl)        |
| Groei van de toeslagen (als DT nog geen schatting heeft) | Begrotingen VWS, VRO en SZW van het nieuwe jaar                   |
| Controle belastingopbrengst                              | Miljoenennota, bijlage belasting- en premieontvangsten            |
| Armoede ter vergelijking (`armoede`)                     | CPB, kerngegevenstabel van de nieuwste MEV (personen, kinderen)   |

Niet elke CBS-tabel heeft elk jaar een nieuw jaar. Neem per sectie het nieuwste jaar en zet dat in `jaar`. Geef in `indexatie.factoren` een factor voor elk jaar waaruit een bron komt (`vanafJaar`), tot het nieuwe modeljaar (D-122). De werkgeverslasten bij `topinkomens` horen bij het jaar van de topinkomens. Heeft Dienst Toeslagen nog geen schatting voor het nieuwe jaar, neem dan de schatting van dit jaar maal de groei in de begrotingen, en begin de bron met `Raming:`. Kopieer ook `data/populatie/spec-<jaar>.yaml` en zet het `zaad` op het nieuwe jaar. Laat de bestanden van het oude jaar staan: een verkiezing met een basispad in dat jaar rekent ermee.

### 3. Controleren

```
npm run valideer
```

Dit controleert alle bestanden. Een fout ziet er bijvoorbeeld zo uit:

```
FOUT  data/parameters/2027.yaml: toeslagen.zorgtoeslag.drempelinkomn — Unrecognized key
```

Dat betekent: in de sectie `toeslagen` → `zorgtoeslag` staat een sleutel `drempelinkomn` die niet bestaat (tikfout voor `drempelinkomen`).

### 4. Kalibreren en testen

```
npm run kalibreer    # maakt de populatie en het kalibratierapport (het nieuwste jaar; een ander jaar: -- 2026)
npm test
npm run golden       # legt de nieuwe kerncijfers vast
```

Golden tests die wijzigen door de nieuwe cijfers zijn verwacht. Leg in de pull request uit wat er verandert en waarom.

### 5. Afronden

Maak `data/pensioenregelingen/<jaar>.yaml` voor het nieuwe jaar (D-104): kopieer het bestand van vorig jaar en zoek per regeling het werknemersdeel, de franchise en het maximum op bij het fonds of in de cao (de bron staat bij elke regeling). Kun je het werknemersdeel niet als één getal vinden, haal de regeling dan weg; noemt het fonds alleen het meeste dat de werkgever mag inhouden, zet dan `werknemerMaximaal: true` (D-105). Rekent het fonds met een franchise per uur, zet dan de bedragen per uur en `perUur: true`. Zijn de cijfers van het nieuwe jaar er nog niet (of kun je de site van het fonds niet lezen), laat dan de delen van vorig jaar staan en begin de bron met `Raming:` en de reden; de site meldt dan bij de regeling dat het een raming is, en `npm run valideer` noemt ze. Vervang ze in een kleine pull request zodra het fonds publiceert (D-124). Een nieuwe regeling toevoegen gaat op dezelfde manier. Zonder bestand voor het jaar toont de site alleen het gemiddelde.

Zet de site om naar het nieuwe jaar (D-125): `JAAR` in `site/src/lib/data.ts`, de naam en omschrijving van `data/presets/huidig.yaml` ("Huidig 2027") en de standaardjaren in `scripts/golden.ts`. Het golden-bestand van vorig jaar blijft staan en `packages/engine/test/golden.test.ts` test beide jaren; voeg het nieuwe jaar toe en haal het jaar van twee jaar terug weg. Een verkiezing of plan met een basispad van vorig jaar rekent vanzelf met de bevolking en de kalibratie van dat jaar, ook in het Scenariolab (dat laadt die bevolking pas als je een partij kiest); houd daarom `data/populatie/<vorig jaar>.json` en `data/kalibratie/<vorig jaar>.yaml` zolang zo'n verkiezing op de site staat. De pagina van het aangenomen Belastingplan van het nieuwe jaar wordt vanzelf een terugblik (vorig jaar naast dit jaar); geef het tabblad een nieuwe naam met `menu` in de `verkiezing.yaml` ("Wat veranderde er in 2027"), tot het Belastingplan van volgend jaar er na Prinsjesdag is.

Haal de nieuwste Gini-index per land op bij de Wereldbank met `npm run gini:landen` (houdt het eerste jaar uit het bestand aan; geef een ander jaar mee, bijvoorbeeld `npm run gini:landen -- 2015`, zodat de lijst ongeveer tien jaar beslaat). Dat zet de plek van Nederland in de wereld bij de Gini op de nieuwste cijfers (D-097).

Voeg bovenaan `data/changelog.yaml` een regel toe met `soort: cijfers`, bijvoorbeeld:

```yaml
- datum: 2027-01-02
  soort: cijfers
  titel: Cijfers van 2027
  tekst: >-
    Nieuwe tarieven, heffingskortingen en toeslagen voor 2027, en een opnieuw gewogen bevolking.
```

De site toont hem op `/wijzigingen`, en de datum komt onderaan elke pagina als "bijgewerkt". Open een pull request en merge na groene CI. De site wordt automatisch bijgewerkt.

## Wat gaat vanzelf mee

Presets (`data/presets/`) en partijplannen (`data/verkiezingen/`) beschrijven alleen **wijzigingen** op de parameters. Ze hoeven bij een nieuw jaar niet te worden aangepast, tenzij een regeling verdwijnt of een andere naam krijgt. `npm run valideer` meldt dat dan.
