# Beslissingen

Nieuwste onderaan. Elke beslissing: wat, waarom, en eventueel wat het zou veranderen.

## Fase 0

### D-001 Repository en hosting

- Openbare repo `Tiniepriest/Box1lab` (werktitel, gekozen door de eigenaar). Naam en domein van de site volgen later.
- Hosting op **GitHub Pages** via GitHub Actions: gratis bij een openbare repo, geen extra account. De site staat onder `https://tiniepriest.github.io/Box1lab/`; daarom staat `base: "/Box1lab"` in `site/astro.config.mjs`. Bij een eigen domein gaat die `base` eruit.

### D-002 TypeScript 6.0 in plaats van 7.0

TypeScript 7 (de nieuwe native compiler) is uit, maar `typescript-eslint`, `@astrojs/check` en `svelte-check` ondersteunen hem nog niet (peer-range tot 6.x). Overstappen zodra dat wel zo is.

### D-003 Monorepo met npm-workspaces

`packages/engine` (pure TS-rekenkern) en `site` (Astro). De engine wordt niet apart gebouwd: Vite en Vitest lezen de TypeScript-bron direct (`exports: ./src/index.ts`). Minder bouwstappen, minder dat kan breken.

### D-004 Lettertypen zelf hosten

IBM Plex via `@fontsource` in plaats van Google Fonts. De site belooft privacy; Google Fonts zou bij elk bezoek het IP-adres naar Google sturen.

### D-005 Onderhoudbaarheid als harde eis

Op verzoek van de eigenaar: nieuwe tarieven en regelingen moeten eenvoudig toe te voegen zijn. Uitgewerkt in `CLAUDE.md` (§ Onderhoudbaarheid): geen bedragen in code, één module per regeling, scenario's als diff, schemavalidatie in CI.

### D-006 Commit-identiteit

Commits gebruiken het GitHub no-reply-adres van de eigenaar, zodat het persoonlijke e-mailadres niet in een openbare geschiedenis komt.

## Fase 1

### D-007 Parameters in YAML met één bron per sectie

Alle beleidsgetallen staan in `data/parameters/<jaar>.yaml`. Elke sectie (één regeling) heeft een verplicht veld `bron`; het schema dwingt dat af. Een bron per losse waarde zou het bestand twee keer zo lang en lastiger leesbaar maken, terwijl de waarden binnen een regeling bijna altijd uit dezelfde publicatie komen. Wijkt één waarde af, dan noemt de `bron` dat.

Schrijfwijze, gekozen voor wie zonder programmeerkennis bijwerkt: percentages als percentage (`35.75`), bedragen in euro per jaar tenzij de naam iets anders zegt (`basisbijdragePerMaand`).

### D-008 Heffingskortingen als staffel

Kortingen worden beschreven als een lijst stukken `{ vanaf, bedrag, tarief }`, precies zoals de Belastingdienst ze publiceert ("€ 5.685 − 6,51% × (inkomen − € 45.592)"). Een nieuwe korting of een extra knik in een bestaande korting is dan alleen een YAML-wijziging. Gevolg: op exact een knikpunt kan de waarde een fractie van een euro verschillen van het prototype (dat `<=` gebruikte waar de staffel `>=` gebruikt); de pariteitstests merken daar niets van.

### D-009 Scenario's als lijst wijzigingen

Een preset, partijplan of lab-instelling is een lijst `{ parameter: "pad.naar.waarde", zet | plus | maal }`. Het pad wordt gecontroleerd tegen de parameters en het resultaat opnieuw tegen het schema. Zo gaat een scenario vanzelf mee naar een nieuw parameterjaar, en faalt de validatie meteen als een regeling hernoemd wordt. De knoppen uit het prototype (bijvoorbeeld `ahk: 100`) zijn `niveau`-velden in de parameters geworden.

### D-010 Netto-koppeling: exacte kortsluiting

`gekoppeldBruto` geeft exact het oorspronkelijke bedrag terug als de belasting erop niet verandert, in plaats van een bisectie die op ±1e-7 uitkomt. Daardoor geeft "huidig beleid als scenario" exact nul verschil (eigenschapstest). Geen meetbaar effect op de pariteit.

### D-011 Populatie in fase 1 nog in de browser gegenereerd

De generator is een letterlijke port van het prototype; alle getallen staan in `data/populatie/spec-2026.yaml`. In fase 3 wordt de populatie offline gegenereerd en herwogen naar `data/populatie/2026.json`, zoals HANDOFF §5.2 voorschrijft.

### D-012 Pariteitsbaseline uit het prototype zelf

`scripts/prototype-golden.cjs` draait de ongewijzigde `prototype/engine.js` en schrijft alle uitkomsten (posten, decielen, winnaars, voorbeeldhuishoudens, curves, oplosser) naar `packages/engine/test/golden/prototype-2026.json`. De TS-engine reproduceert die tot op €0,001 mld per post, wat strenger is dan de ±0,1 mld uit de handoff. Alle referentiecijfers uit HANDOFF §2 worden gehaald, inclusief de oplosser (vrijstelling €26.675, tarieven × 0,8146).

### D-013 Leesbare foutmeldingen

Schema-objecten zijn `strict`: een onbekende sleutel is een fout in plaats van stil genegeerd. Meldingen noemen bestand en pad, bijvoorbeeld `data/parameters/2027.yaml: toeslagen.zorgtoeslag.drempelinkomn`.

## Fase 2

### D-014 Officiële bedragen 2026

Alle parameters zijn gecontroleerd tegen officiële bronnen (zie `bron` per sectie in `data/parameters/2026.yaml`). Gewijzigd ten opzichte van het prototype:

| Onderdeel                    | Prototype           | Nu                                       | Bron                                       |
| ---------------------------- | ------------------- | ---------------------------------------- | ------------------------------------------ |
| AOW-tarief eerste schijf     | 17,80%              | 17,85%                                   | Belastingdienst, tarieven 2026             |
| Ouderenkorting, afbouw vanaf | € 45.000            | € 46.002                                 | Belastingdienst, Fiscale Informatie 2026   |
| Alleenstaande-ouderenkorting | ontbrak             | € 540                                    | idem                                       |
| Arbeidskorting AOW'ers       | 0                   | eigen tabel (max € 2.840)                | Belastingdienst, tabel arbeidskorting 2026 |
| Combinatiekorting AOW'ers    | als niet-AOW        | 5,72%, max € 1.514                       | Belastingdienst, Fiscale Informatie 2026   |
| Eigenwoningforfait           | 0,35% van alle WOZ  | tabel + villataks 2,35% boven € 1,35 mln | Belastingdienst, Fiscale Informatie 2026   |
| Wet Hillen                   | ontbrak             | 71,867%                                  | idem                                       |
| AOW (bruto per jaar)         | € 19.800 / € 13.600 | € 21.056 / € 14.467                      | SVB                                        |
| Kinderbijslag                | € 1.400 per kind    | € 1.187–1.696 naar leeftijd              | SVB                                        |
| Nominale zorgpremie          | € 2.000             | € 1.884                                  | Rijksoverheid                              |
| Zvw-bijdrage AOW'ers         | ontbrak             | 4,85% tot € 79.409                       | Belastingdienst, loonheffingen 2026        |

Overgenomen uit het prototype en nu bevestigd: schijven en tarieven, algemene heffingskorting (ook AOW), arbeidskorting, combinatiekorting, maximaal aftrektarief 37,56%.

### D-015 Toeslagen exact volgens de rekenregels van Dienst Toeslagen

De vier toeslagen volgen nu de officiële rekenmethode 2026, getest met alle bruikbare rekenvoorbeelden uit de publicaties "Berekening <toeslag> 2026" van Dienst Toeslagen:

- **Zorgtoeslag**: standaardpremie − normpremie, met harde inkomensgrenzen en vermogenstoets.
- **Huurtoeslag**: de nieuwe lineaire berekening vanaf 2026 (delen A–D, basishuur, kwaliteitskortings- en aftoppingsgrens, inkomensafhankelijke correctie). Niet gemodelleerd: de lagere huurgrens voor jongeren onder 21 en medebewoners.
- **Kindgebonden budget**: bedrag per kind, leeftijdsverhogingen, alleenstaande-ouderkop, afbouw boven het drempelinkomen.
- **Kinderopvangtoeslag**: de volledige tabel 2026 (69 inkomensgroepen, eerste en volgend kind), maximale uurprijzen per opvangsoort en het maximum van 230 uur per maand. De tabel is met een script uit de officiële PDF overgenomen en gecontroleerd op aansluiting.

**Tegenstrijdige bron:** het Handboek Toeslagen noemt voor het kindgebonden budget een afbouw van 7,10%; de rekenpublicatie 2026 gebruikt 7,6% en haar rekenvoorbeelden kloppen alleen met 7,6%. We volgen de rekenpublicatie.

### D-016 Eigen woning in het belastbaar inkomen

Het prototype verrekende de eigen woning als losse correctie tegen het schijftarief. Nu telt het saldo (forfait − rente − Hillen-aftrek) mee in het belastbaar inkomen van de hoogste verdiener, zoals in de wet. Daardoor:

- werken de heffingskortingen op het juiste verzamelinkomen;
- telt de eigen woning mee in het toetsingsinkomen voor de toeslagen (hypotheekrente verhoogt dus de toeslagen);
- geldt de aftrekbeperking: aftrek in een schijf boven 37,56% levert maar 37,56% op.

Gevolg voor het scenario "zonder hypotheekrenteaftrek": de opbrengst daalt van € 9,4 naar € 7,3 mld, vooral omdat de Wet Hillen nu een groot deel van het forfait compenseert zodra de rente niet meer aftrekbaar is, en omdat de aftrekbeperking al in het basispad zit.

### D-017 Netto-koppeling per uitkeringssoort

AOW en bijstand zijn netto gekoppeld, WW en WIA niet (instelbaar in `uitkeringen.nettoKoppeling`). In de populatie is de onderste helft van de uitkeringsinkomens bijstand en de bovenste helft WW/WIA; dat is een aanname tot fase 3.

### D-018 Zvw: alleen de bijdrage van AOW'ers

De inkomensafhankelijke bijdrage Zvw die mensen zelf betalen, is opgenomen voor AOW'ers (4,85% over AOW en pensioen). De werkgeversheffing Zvw (6,10%) en de werknemersverzekeringen vallen **buiten het model**: die betaalt de werkgever of uitkeringsinstantie, en ze veranderen het besteedbaar inkomen van huishoudens niet direct.

### D-019 Bewust niet gemodelleerd

- AOW'ers met inkomen uit werk (de AOW-tabel van de arbeidskorting staat wel in de parameters).
- Woonlandfactoren, de 50%-regel voor niet-verzekerde partners (zorgtoeslag), huurtoeslag voor jongeren en medebewoners, kinderen met eigen inkomen.
- Vermogen: de vermogenstoetsen zitten in de rekenregels, maar de populatie heeft nog geen vermogen (iedereen 0). Het invoerformulier (fase 4) vraagt er wel naar.
- Afronding op hele euro's per maand, zoals Dienst Toeslagen doet: het model rekent onafgerond.

### D-020 Verschillen met de baseline van het prototype

`npm run vergelijk` (huidig stelsel 2026, statisch):

| Post                      | Prototype | Nu    |
| ------------------------- | --------- | ----- |
| IB + premies na HRA (mld) | 166,3     | 165,9 |
| Hypotheekrente (mld)      | 23,7      | 23,7  |
| Zorgtoeslag (mld)         | 5,4       | 5,3   |
| Huurtoeslag (mld)         | 6,2       | 14,3  |
| Kindgebonden budget (mld) | 4,1       | 6,7   |
| Kinderopvangtoeslag (mld) | 6,3       | 6,5   |

| Scenario               | Saldo prototype | Saldo nu | Armoede prototype | Armoede nu | Gini prototype | Gini nu |
| ---------------------- | --------------- | -------- | ----------------- | ---------- | -------------- | ------- |
| huidig                 | 0,0             | 0,0      | 11,3%             | 6,9%       | 0,271          | 0,255   |
| vlaktaks-40            | 30,7            | 30,5     | 23,4%             | 25,5%      | 0,331          | 0,328   |
| drie-schijven-35-40-45 | 20,8            | 20,3     | 22,7%             | 24,0%      | 0,330          | 0,327   |
| zonder-huurtoeslag     | 5,6             | 5,6      | 14,9%             | 14,5%      | 0,282          | 0,277   |
| zonder-hra             | 9,4             | 7,3      | 11,5%             | 7,4%       | 0,265          | 0,251   |
| zonder-hra-en-forfait  | 5,5             | 6,0      | 11,5%             | 7,4%       | 0,268          | 0,252   |

Oplosser vlaktaks: vrijstelling € 26.675 → € 26.257; tarieven × 0,815 → × 0,818.

**Verklaring.** De begrotingseffecten (saldo) blijven dicht bij het prototype, omdat ze per post worden geschaald naar de begrotingstotalen. De verdelingscijfers verschuiven wel, en daar zit één groot probleem:

- **De populatie past niet bij de exacte regels.** Met de echte formules zou de synthetische populatie € 14,3 mld huurtoeslag en € 6,7 mld kindgebonden budget krijgen, tegen € 5,6 en € 3,6 mld in de begroting (schaalfactoren 0,39 en 0,54). Het prototype verborg dit door de formules te "kalibreren" op de totalen. De regels zijn nu goed (ze halen de officiële rekenvoorbeelden); de populatie heeft te veel huurders met een huur en inkomen die recht geven op toeslag, geen niet-gebruik, en mogelijk te veel gezinnen in de afbouwzone. Dit is precies het werk van fase 3 (herwegen naar CBS-marges, waaronder het aantal ontvangers per toeslag).
- **Armoede daalt van 11,3% naar 6,9%.** Vooral bij AOW'ers (hogere AOW volgens de SVB, en de royalere huurtoeslag vanaf 2026) en bij huurders met lage inkomens. Omdat de toeslagen in de populatie te ruim uitvallen (zie hierboven), is dit cijfer te laag; het CBS-armoederisico ligt rond de 13–14%. **Tot fase 3 zijn de verdelingscijfers (armoede, Gini, decielen) niet betrouwbaar.**
- De kalibratiedoelen zelf (zoals € 3,6 mld kindgebonden budget) komen nog uit het prototype en worden in fase 3 gecontroleerd tegen de Miljoenennota 2026.

## Fase 3

### D-021 Populatie: structuur van CBS, inhoud uit aannames, herwogen naar marges

De populatie wordt offline gemaakt door `npm run kalibreer` (scripts/kalibreer.ts) en opgeslagen in `data/populatie/2026.json`; de site laadt alleen dat bestand.

1. **Structuur uit CBS.** Het startpunt zijn de 136 cellen (leeftijd referentiepersoon × samenstelling) uit CBS 71486ned, 1 januari 2026. Elke cel met minstens 1.000 echte huishoudens krijgt synthetische huishoudens naar rato (in totaal 4.024). "Overig huishouden" (48.384, 0,6%) zit er niet in.
2. **Inhoud uit aannames.** Inkomens (lognormaal, leeftijdsprofiel), pensioenen, woning (koop/corporatie/particulier, huur, WOZ, hypotheek), kinderleeftijden en kinderopvang volgen uit `data/populatie/spec-2026.yaml`. Dat zijn bewust aannames; ze hoeven alleen genoeg variatie te geven.
3. **Herweging** met begrensde raking (Deville & Särndal 1992; `scripts/populatie/herweeg.ts`, met unit tests) naar 32 marges tegelijk: huishoudens per samenstelling en leeftijdsgroep (CBS), koop/corporatie (CBS 82900NED), ontvangers en uitgaven per toeslag (Dienst Toeslagen, raming 2026), betaalde hypotheekrente en huurwaarde eigen woning (CBS 84493NED) en de negen decielgrenzen van het besteedbaar huishoudinkomen (CBS 83934NED). Gewichten mogen hoogstens een factor 5 omhoog of omlaag.

Resultaat (zie `docs/kalibratie-2026.md`): geconvergeerd in 5 iteraties; alle marges binnen 0,1%; mediane gewichtsfactor 0,91, 90% tussen 0,32 en 1,94. Schaalfactoren van de toeslagen 1,00 (eis 0,9–1,1); decielgrenzen binnen 0,2% van CBS (eis 5%).

### D-022 Belasting wordt niet geschaald, wel gecontroleerd

Voor box 1 alleen bestaat geen gepubliceerd totaal: de Miljoenennota noemt de loon- en inkomensheffing (€ 155,2 mld) voor alle boxen samen, en de raming voor box 3 schommelt tussen € 8,2 en 11,5 mld. Een schaalfactor op basis van een geschat box 1-totaal zou de scenario's een schijnzekerheid geven. Daarom: **schaalfactor belasting = 1**, en de opbrengst volgt uit de herwogen inkomensverdeling. Ter controle meldt het rapport de modelopbrengst (€ 152,0 mld) naast twee controlegetallen: 95% van wat huishoudens volgens CBS betalen aan belasting op inkomen en premies volksverzekeringen (alle boxen, geïndexeerd), en 105% van box 1 + box 2 volgens de Miljoenennota. Omdat box 2, box 3 en ondernemerswinst niet in het model zitten, is een uitkomst tussen die twee plausibel.

### D-023 Meerderjarige thuiswonende kinderen

CBS telt alle thuiswonende kinderen mee, ook volwassenen. In het model hadden die geen inkomen, waardoor gezinnen met volwassen kinderen arm leken en de herweging extreme gewichten nodig had (armoede 22%). Nu hebben kinderen vanaf 18 jaar (parameter `zorg.volwassenVanaf`) een eigen inkomen (bijbaan of werk, aannames in de spec), betalen ze eigen belasting en nominale premie, krijgen ze eigen zorgtoeslag, en telt hun inkomen mee in het rekeninkomen voor de huurtoeslag (onder 23 jaar boven de vrijstelling van € 6.218, bron: Berekening huurtoeslag 2026). Dienst Toeslagen telt zorgtoeslagontvangers per persoon; het model telt ze nu ook zo.

### D-024 Equivalentieschaal OECD-gemodificeerd

Kinderen vanaf 14 jaar tellen als volwassene (0,5), jongere kinderen als 0,3. Dat is de standaard OECD-gemodificeerde schaal; het prototype telde alle kinderen als 0,3. CBS gebruikt een eigen schaal, dus gestandaardiseerde inkomens zijn niet één op één vergelijkbaar met CBS-cijfers.

### D-025 Hetzelfde inkomensbegrip als CBS bij het kalibreren

CBS telt in het besteedbaar inkomen het voordeel van wonen in een eigen woning mee (huurwaarde, 2024: € 38,3 mld) en trekt de betaalde hypotheekrente af (€ 23,3 mld). Zonder die correctie moesten eigenaren in het model meer loon krijgen om op de CBS-decielgrenzen uit te komen, en betaalden ze te veel belasting (€ 159,8 mld). De kalibratie rekent daarom met: besteedbaar (model) − hypotheekrente + huurwaarde, met de huurwaarde evenredig aan de WOZ-waarde. **Alleen voor de kalibratie**: de uitkomsten op de site gebruiken het gewone besteedbaar inkomen van het model.

### D-026 Kalibratiedoelen vervangen

De doelen uit het prototype bleken deels onjuist. Nu: toeslagen volgens Dienst Toeslagen (raming 2026: zorgtoeslag € 6,3 mld, huurtoeslag € 5,6 mld, kindgebonden budget € 4,7 mld in plaats van 3,6, kinderopvangtoeslag € 5,7 mld in plaats van 6,6); hypotheekrente volgens CBS (€ 23,3 mld, 2024, niet geïndexeerd). Inkomensgrenzen van CBS 2024 zijn naar 2026 geïndexeerd met de cao-loonstijging marktsector (CPB MEV 2027: 5,3% en 4,3%, factor 1,0983).

### D-027 Controle in CI

`npm run kalibreer:controle` maakt de populatie opnieuw en vergelijkt die met het opgeslagen bestand. Verandert iemand de parameters, de doelen of de spec zonder opnieuw te kalibreren, dan faalt CI met de opdracht om `npm run kalibreer` te draaien.

### D-028 Verschillen met fase 2 en het prototype

| Scenario               | Saldo prototype | Saldo fase 2 | Saldo nu | Armoede prototype | Armoede nu | Gini nu |
| ---------------------- | --------------- | ------------ | -------- | ----------------- | ---------- | ------- |
| huidig                 | 0,0             | 0,0          | 0,0      | 11,3%             | 9,9%       | 0,227   |
| vlaktaks-40            | 30,7            | 30,5         | 41,6     | 23,4%             | 20,1%      | 0,274   |
| drie-schijven-35-40-45 | 20,8            | 20,3         | 29,4     | 22,7%             | 19,1%      | 0,274   |
| zonder-huurtoeslag     | 5,6             | 5,6          | 5,6      | 14,9%             | 11,8%      | 0,236   |
| zonder-hra             | 9,4             | 7,3          | 7,9      | 11,5%             | 10,3%      | 0,225   |
| zonder-hra-en-forfait  | 5,5             | 6,0          | 6,9      | 11,5%             | 10,2%      | 0,226   |

- **Vlaktaks en drie schijven leveren meer op** dan in het prototype. De posten verschuiven: belasting box 1 +7,9 (prototype −3,1) omdat de herwogen populatie meer inkomen heeft in de schijf die nu 40% gaat betalen; eigen woning +8,0 (prototype +5,5) door de forfaittabel, aftrekbeperking en de CBS-hypotheekrente; de netto-koppeling kost nu € 0,7 mld (prototype: € 2,2 mld besparing), omdat alleen AOW en bijstand gekoppeld zijn. Omdat de belasting niet meer geschaald wordt, zijn deze bedragen gevoeliger voor de inkomensverdeling bovenin, die niet direct gekalibreerd is (boven P90 volgt de verdeling uit de aannames).
- **Armoede 9,9%** onder het huidige beleid. De Gini van 0,227 is waarschijnlijk te laag: inkomen uit vermogen, aanmerkelijk belang en onderneming zit niet in het model, en dat zit vooral bovenin.

### D-029 Bekende beperkingen van de populatie

- Geen ondernemers, dga's of vermogensinkomen (box 2/3); hun inkomen telt als loon.
- Geen vermogen, dus de vermogenstoetsen van de toeslagen doen in de populatie niets.
- De verdeling boven P90 en de verdeling binnen decielen volgen uit de aannames.
- Niet-gebruik van toeslagen wordt niet apart gemodelleerd; de herweging vangt het grotendeels op via de ontvangersaantallen.

## Fase 4

### D-030 Kleuren winst en verlies gevalideerd

De vijf klassen (verlies groot, verlies, ~0, winst, winst groot) zijn per modus doorgerekend met de dataviz-validator: aangrenzende klassen zijn ook bij rood-groen-kleurenblindheid te onderscheiden (ΔE ≥ 12) en bij normaal zicht (ΔE ≥ 15). Daarvoor zijn de lichte tussentinten en het neutrale midden iets aangepast; de polen blauw `#2a78d6` en oranje `#eb6834` uit de handoff blijven. Tekst in de betekeniskleuren krijgt eigen, donkerdere tokens (`--gain-tekst`, `--loss-tekst`) die voldoen aan WCAG AA (≥ 5,4:1).

Vervangen door D-069 (groen en rood, op verzoek van de eigenaar).

### D-031 Rekenen in een Web Worker

Laden van de populatie, de basis bouwen, scenario's doorrekenen en de oplosser draaien in een Web Worker (`site/src/lib/rekenwerker.ts`), zoals HANDOFF §5.1 voorstelt. Alleen samenvattingen gaan terug naar de pagina. Bij snel schuiven telt alleen het laatste antwoord. Gevolg: blokkeertijd op de labpagina van 370 naar 60 ms; de oplosser (45 doorrekeningen) bevriest de pagina niet meer. De browser valideert het populatiebestand niet opnieuw tegen het schema; dat doen de build en CI al.

### D-032 Grafieken op ware breedte

Eigen SVG-componenten (`site/src/components/grafieken/`) die op de werkelijke breedte van hun container tekenen in plaats van te schalen. Zo blijft tekst op een telefoon even groot als op een groot scherm. Elke grafiek heeft een titel als vraag, een zin uitleg, een legenda, een tooltip en een tabelweergave (HANDOFF §7).

### D-033 Rekenregels voor de site in de engine

Ook wat de site nodig heeft voor invoer zit in de engine, zodat de site geen eigen rekenregels heeft: het invoerformulier en de omzetting naar een huishouden (`invoer.ts`, met vakantiegeld en AOW-leeftijd als parameter), de scenariocode (`scenario/code.ts`), "je plek in Nederland" (`metrics/positie.ts`) en de marginale druk van één persoon. "Weet ik niet" in het formulier gebruikt de mediaan uit de populatie, geen verzonnen bedrag.

### D-034 Labknoppen als data

De knoppen in het scenariolab staan in `data/lab/knoppen.yaml`. Een regeling in het lab zetten is een regel in dat bestand; CI controleert dat elke knop naar een bestaande parameter van het juiste type wijst. De huishoudtypes voor de curves staan in `data/voorbeelden/huishoudens.yaml`.

### D-035 Privacy

Invoer blijft in de browser. Onthouden in `localStorage` alleen als de bezoeker dat aanzet; "Wis mijn gegevens" haalt het weg; zonder `localStorage` werkt alles gewoon. Geen cookies, geen externe lettertypen of scripts.

### D-036 Browsercontrole in CI

`npm run schermafdrukken` start de gebouwde site, opent alle pagina's in Chrome (375 en 1280 px, licht en donker), faalt bij fouten in de console of horizontaal scrollen, controleert of het rekenen werkt (preset, budgetneutraal, calculator) en bewaart schermafdrukken. In CI is dat een aparte job; de schermafdrukken staan als artefact bij elke run.

### D-037 Lighthouse

Gemeten lokaal met Lighthouse 12 (mobiel profiel): alle vijf pagina's 98–100 op prestaties, toegankelijkheid, best practices en SEO.

## Fase 5

### D-038 Voorstellen met eigen pagina en deelafbeelding

Elk voorstel uit `data/presets/` krijgt een kaart op `/voorstellen` en een eigen pagina (`/voorstellen/<id>`) met kerncijfers, een tabel per inkomensgroep en een knop naar het lab. De cijfers worden tijdens de build uitgerekend op de volledige populatie, dus zonder JavaScript in de browser. Een preset kan een `uitleg` hebben. Toegevoegd: toeslagen afschaffen, hypotheekrenteaftrek naar 30%, algemene heffingskorting + € 500. Het voorstel "basisinkomen" uit de handoff zit er niet in: daarvoor is een nieuwe regeling nodig (een uitkering voor iedereen), die past bij `docs/NIEUWE-REGELING.md`.

### D-039 Deelafbeeldingen tijdens de build

Per voorstel en één algemene: 1200 × 630, gemaakt met Satori (opmaak naar SVG) en resvg (SVG naar PNG), in IBM Plex uit `@fontsource`. Geen externe dienst. Gedeelde scenariolinks uit het lab krijgen de algemene afbeelding, want er is geen server (HANDOFF §6). `npm audit` meldt een matig lek in `fflate` (via Satori: oneindige lus bij kapotte ZIP-bestanden). Satori draait alleen tijdens de build op onze eigen lettertypen en komt niet in de browser; niet uitbuitbaar, dus geaccepteerd.

### D-040 Uitleg als MDX met rekenende voorbeelden

Vijf artikelen in `site/src/content/uitleg/` (armoedeval, marginale druk, toeslagen, hypotheekrenteaftrek, decielen). Bedragen in de tekst komen rechtstreeks uit het parameterbestand, zodat de artikelen na een jaarlijkse update kloppen. Elk artikel heeft een klein interactief voorbeeld dat met de engine rekent. MDX-bestanden staan in `.prettierignore`, omdat Prettier uitdrukkingen in MDX kapotmaakte (`*` werd `\*`).

### D-041 Vergelijken

In het lab kun je je scenario naast een voorstel zetten: kerncijfers en verandering per inkomensgroep in één tabel.

## Fase 6

### D-042 Partij = lijst maatregelen op het basispad

Elke partij is één YAML-bestand in `data/verkiezingen/<verkiezing>/`, met per maatregel een parameterwijziging (`plus`, `factor` of `zet`), een bron met verplicht paginanummer en een zekerheid (`hoog`, `middel`, `laag`). Zo is een partijprogramma hetzelfde als een preset: een diff op een parameterset, die bij een nieuw parameterjaar vanzelf meegaat. Raakt één belofte meerdere parameters (bijvoorbeeld beide knikken van de algemene heffingskorting), dan staat dat onder `wijzigingen` in één maatregel, zodat de site het als één belofte toont. Schema en controles in `packages/engine/src/verkiezing.ts`; de werkwijze in `docs/METHODIEK-VERKIEZINGEN.md`.

### D-043 Controles in CI en vier-ogen-principe

`npm run valideer` controleert elk partijbestand, ook concepten: bestaan alle parameters, verwijst elke bron naar een bekend document, heeft elke maatregel met zekerheid `middel` of `laag` een toelichting, levert het programma een geldige parameterset op. `status: gepubliceerd` zonder `gecontroleerd_door` laat de build falen. De site toont alleen gepubliceerde partijen; `PUBLIC_VERKIEZINGEN_PREVIEW=1 npm run build` maakt een previewbuild met concepten, gemarkeerd als concept.

### D-044 Effect per maatregel stapelend

Het effect per maatregel op een huishouden wordt berekend door de maatregelen in volgorde van het bestand op te stapelen: het effect van maatregel n is het verschil tussen "maatregel 1 t/m n" en "1 t/m n−1". Zo tellen de effecten precies op tot het totaal (getest). Nadeel: bij maatregelen die op elkaar inwerken hangt de toerekening af van de volgorde. Dat staat in de methodiek; een volgorde-onafhankelijke toerekening (Shapley) kan later, maar kost veel meer rekenwerk.

### D-045 Basispad voorlopig 2026

HANDOFF §4.3 vraagt het vastgestelde beleid voor het eerste kabinetsjaar. Dat parameterbestand bestaat nog niet; de voorbeeldverkiezing rekent daarom op 2026 en de site zegt dat erbij (`basispad.toelichting`).

### D-046 Alleen fictieve partijen

Echte partijdata pas na akkoord van de eigenaar (HANDOFF §10). De voorbeeldverkiezing heeft drie verzonnen partijen (A en B gepubliceerd, C concept) met bronnen op example.org. De pagina `/verkiezingen/voorbeeld` heeft een duidelijke waarschuwing, staat niet in het menu of op de home en heeft `noindex`. Weergave volgens HANDOFF §4.1: alfabetisch met sorteerknop op uitkomst, winst blauw en verlies oranje, geen partijkleuren of logo's, disclaimer dat het CPB leidend is.

## Fase 7

### D-047 Changelog als data

De publieke lijst van wijzigingen staat in `data/changelog.yaml` (nieuwste bovenaan, met soort `nieuw`, `cijfers`, `model` of `correctie`) en verschijnt op `/wijzigingen`. `npm run valideer` controleert het schema, de volgorde en dat de hoogste `modelversie` gelijk is aan `MODEL_VERSIE` (nu in `packages/engine/src/versie.ts`). Onderaan elke pagina staat "bijgewerkt" met de datum van de nieuwste regel, niet de builddatum: die verandert ook bij een tikfout of een update van een afhankelijkheid. De regels voor de fasen 1 t/m 7 zijn achteraf toegevoegd met de datums van de commits. Fase 3 (bevolking) veranderde de uitkomsten maar niet de rekenregels, en dus niet de modelversie.

### D-048 Meld een fout via een GitHub-formulier

"Meld een fout" opent het formulier `.github/ISSUE_TEMPLATE/fout.yml`, met pagina en versie al ingevuld. In de browser zet een klein script bij aanraken de huidige link in het veld "pagina"; in het lab zit het scenario daar al in. Calculatorinvoer staat nooit in de link en gaat dus niet mee (privacy-eis). Het formulier zegt dat de melding openbaar is. Melden kan alleen met een GitHub-account; een e-mailadres of formulier zonder account vraagt een externe dienst en een keuze van de eigenaar. De link staat onderaan elke pagina en onder de calculator, het lab, elk voorstel en de verkiezingspagina.

### D-049 Geen analytics; advertenties misschien later

Besluit van de eigenaar: nu geen analytics. Later misschien advertenties. Daarvoor eerst beslissen: advertentienetwerken plaatsen meestal cookies of volgen bezoekers. Dat vraagt een toestemmingsbanner (AVG, Telecommunicatiewet) en botst met de belofte op de pagina Over ("geen cookies, geen scripts van andere partijen"). Ook kunnen advertenties naast verkiezingscontent afbreuk doen aan de neutraliteit. Een contextuele advertentie zonder tracking of een sponsorvermelding past beter. Er is nu niets ingebouwd.

### D-050 Geen licentie

Besluit van de eigenaar: voorlopig geen licentie. De code is openbaar te bekijken, maar alle rechten zijn voorbehouden. Dat staat in de README.

### D-051 GitHub Pages, geen eigen domein

Besluit van de eigenaar. Overstappen naar een eigen domein later: in `site/astro.config.mjs` `site` aanpassen en `base` weghalen, een `CNAME`-bestand in `site/public/`, en de DNS bij de domeinregistrar. Alle interne links gaan via `pad()` en de repolink via `site/src/lib/project.ts`, dus verder hoeft er niets te veranderen.

## Fase 8a: formulier en privacy (verbeterlijst van de eigenaar)

### D-052 Situatie onthouden zolang het tabblad openstaat

Besluit van de eigenaar (punt 7b). Wat je invult, bewaren we in `sessionStorage`: alleen in deze browser, alleen voor dit tabblad, weg als je het sluit. Zo gaat je situatie mee naar het lab, de voorstellen en de verkiezingen. Langer bewaren (`localStorage`) blijft alleen op verzoek ("Onthoud ook als ik het tabblad sluit"). "Wis mijn gegevens" haalt beide weg. Het voorbeeld waarmee het formulier start, bewaren we pas als je iets verandert; anders zou het voorbeeld als "jouw situatie" in het lab verschijnen. De privacytekst bij het formulier en op de pagina Over is herschreven. Dit wijkt af van HANDOFF §3.3 ("optioneel lokaal onthouden"): er gaat nog steeds niets naar een server, en sessieopslag is functioneel en op verzoek van de bezoeker, dus geen toestemmingsbanner nodig.

### D-053 Formulier eenvoudiger

- "Weet ik niet" is weg. Het vulde een mediaan uit de modelbevolking in, en daar had niemand iets aan. Nu staat bij elk veld waar je het bedrag vindt (huurcontract, gemeentelijke aanslag of WOZ-waardeloket, jaaropgave hypotheek).
- "Anders" bij wonen is weg: het rekende precies hetzelfde als huur met € 0. Oude bewaarde invoer met "anders" wordt bij het lezen omgezet naar huur € 0.
- Nieuw veld bij loondienst: "Extra per jaar" (13e maand, eindejaarsuitkering, bonus), opgeteld bij het jaarinkomen. Het bijzonder tarief op de loonstrook speelt geen rol, want het model rekent met het hele jaar, zoals de aangifte.
- Een zzp'er krijgt geen vakantiegeld bijgeteld, en vult zijn winst in.

### D-054 Overige aftrekposten met bron

De vaste € 4 mld uit het prototype (TODO: bron nodig) is vervangen door het budgettair belang per regeling uit de Miljoenennota 2027, tabel 4.3.2, kolom 2026: persoonsgebonden aftrek 0,804, lijfrentepremieaftrek 1,378, premieaftrek arbeidsongeschiktheidsverzekering 0,626, zelfstandigenaftrek 0,306, startersaftrek 0,117, meewerkaftrek 0,007 en mkb-winstvrijstelling 2,730; samen € 5,968 mld. In het parameterbestand staat nu per post een bedrag (`posten`), zodat de jaarlijkse update gewoon de nieuwe tabel overneemt. De ondernemersfaciliteiten staan hier omdat de modelbevolking geen aparte zelfstandigen heeft.

Golden-verschil: alleen de voorstellen die de overige aftrekposten afschaffen veranderen. Vlaktaks 40%: saldo € 41,62 → € 43,59 mld; drie schijven: € 29,35 → € 31,32 mld (beide + € 1,968 mld, precies het verschil). De oplosser voor de budgetneutrale vlaktaks geeft daardoor een vrijstelling van € 28.322 in plaats van € 27.796 en tariefsfactor 0,7368 in plaats van 0,7487.

### D-055 Sitemap

`@astrojs/sitemap` maakt `sitemap-index.xml` tijdens de build, zonder verkiezingen met fictieve partijen. Een `robots.txt` heeft geen zin: zoekmachines lezen die alleen op de hoofdmap van het domein (`tiniepriest.github.io/robots.txt`), en die valt buiten deze repo. Om Google de sitemap te laten gebruiken, kan de eigenaar hem gratis aanmelden in Google Search Console.

## Fase 8b: bijstand, zzp en pensioen (verbeterlijst punten 1, 6 en 8)

### D-056 Bijstand volgt uit de norm

Je vult bij bijstand geen bedrag meer in. Het model neemt de netto norm per maand inclusief vakantiegeld (Rijksoverheid, 1 januari en 1 juli 2026) en rekent terug naar het bruto bedrag waarover de gemeente loonheffing inhoudt (`brutoVoorNetto`, dezelfde bisectie als de netto-koppeling). Een alleenstaande krijgt de alleenstaandennorm, een paar in de bijstand ieder de helft van de gezinsnorm, en als de partner werkt, vult de bijstand aan tot de gezinsnorm (min het netto inkomen van de partner). Niet in het model: jongerennormen (onder 21), de kostendelersnorm, vrijlatingen en de AOW-normen (AIO). In de calculator staat bij bijstand geen marginale druk en geen inkomenscurve, want bijverdienen gaat van de uitkering af. De voorbeeldhuishoudens en de nagebootste bevolking gebruiken dezelfde regel.

### D-057 Zelfstandigen

Een zzp'er vult de winst in. Het model trekt de zelfstandigenaftrek (€ 1.200, alleen met urencriterium), eventueel de startersaftrek (€ 2.123) en daarna de mkb-winstvrijstelling (12,7%) af, en rekent de inkomensafhankelijke bijdrage Zvw (4,85%) over de belastbare winst. De arbeidskorting gaat over de winst vóór die aftrekposten (Wet IB 2001, art. 8.11 lid 2: "winst uit onderneming", niet de belastbare winst). Verliesverrekening en investeringsaftrek zitten er niet in. Zelfstandigenaftrek en mkb-winstvrijstelling zijn knoppen in het lab.

In de nagebootste bevolking is 13% van de werkenden zelfstandig (60% met urencriterium); de herweging stemt het aantal huishoudens met een zelfstandige af op CBS (1,19 mln, 84493NED, 2024). De zelfstandigenaftrek en de mkb-winstvrijstelling zijn daardoor uit de overige aftrekposten gehaald (die zijn nu € 2,932 mld); starters- en meewerkaftrek blijven daar, want de bevolking heeft geen starters of meewerkende partners. Controle: de winst in het model is € 72,4 mld tegen € 65,2 mld bij CBS (geïndexeerd), 11% hoger.

### D-058 Pensioenpremie van werknemers

Werknemers betalen het werknemersdeel van de pensioenpremie; dat wordt op het loon ingehouden en verlaagt het fiscale loon, dus ook de belasting, de arbeidskorting en het toetsingsinkomen voor de toeslagen. Standaard rekent het model met de regeling van ABP, het grootste fonds: 8,13% van het loon tussen € 19.200 en € 137.800. In het formulier kun je kiezen voor de schatting, het bedrag van je loonstrook of geen pensioen. In de nagebootste bevolking betaalt iedere werknemer de standaardpremie: samen € 22,1 mld, tegen € 21,0 mld bij CBS (geïndexeerd, +5%). Dat een deel van de werknemers geen pensioen opbouwt en andere fondsen anders rekenen, valt daar ongeveer tegen weg.

De marginale druk laat de pensioenpremie buiten beschouwing: het is opbouw voor later, geen verlies. Besteedbaar inkomen is wel na pensioenpremie, net als bij CBS.

### D-059 Herweging en golden-verschillen

De nagebootste bevolking is opnieuw gemaakt (andere toevalsreeks door de nieuwe kenmerken) en herwogen met de extra marge voor zelfstandigen. Alle schaalfactoren blijven 1,00 en de decielgrenzen kloppen binnen 0,1%. De belastingopbrengst in het model daalt van € 152,0 naar € 144,1 mld, vooral door de pensioenpremie en de ondernemersaftrek; dat is nu vrijwel gelijk aan de € 144,7 mld box 1 en box 2 uit de Miljoenennota. Armoede 9,9% → 10,3%, Gini 0,227 → 0,225.

Golden-verschillen (modelversie 0.3.0):

- Saldo van de voorstellen: vlaktaks € 43,59 → € 41,86 mld; drie schijven € 31,32 → € 29,62 mld; hogere algemene heffingskorting −€ 4,45 → −€ 4,50 mld; de andere voorstellen veranderen minder dan € 0,1 mld. De oplosser geeft een vrijstelling van € 27.836 (was € 28.322).
- Voorbeeldhuishoudens: werkenden betalen nu pensioenpremie, dus minder belasting en iets meer toeslag, maar minder besteedbaar (P50 € 65.743 → € 64.536). P10 (bijstand) krijgt de norm: netto precies € 16.926, besteedbaar € 21.033 → € 21.993.

## Fase 8c: jouw situatie overal (verbeterlijst punten 7 en 11)

### D-060 "Wat betekent dit voor jou?"

Eén component (`JouwEffect.svelte`) laat het effect van een scenario op het eigen huishouden zien: wat je per maand meer of minder overhoudt, met belasting, toeslagen en kinderbijslag nu en straks. Hij gebruikt de bewaarde situatie (D-052), en wie niets bewaard heeft, kan het formulier in het blok zelf openen. Het blok staat in het scenariolab (onder de landelijke kerncijfers, rekent mee met elke knop) en op elke voorstelpagina. De rij "Jij" in de grafiek met voorbeeldhuishoudens volgt dezelfde situatie. De verkiezingspagina deed dit al per maatregel; echte partijen krijgen het zo vanzelf.

Op Jouw situatie staat een grafiek "Wat doen de voorstellen met jou?" met het verschil per maand per voorstel en een link naar het voorstel.

De staafgrafiek zet labels boven de staven als ze er niet naast passen (vooral op een telefoon).

## Fase 8d: cijfers 2027 (verbeterlijst punt 10)

### D-061 Voorlopig parameterjaar 2027

Besluit van de eigenaar: nu al live, duidelijk gemarkeerd als voorlopig. Een parameterbestand heeft daarvoor een `status` (`definitief` of `voorlopig`) en een `toelichting` die de site toont.

`data/parameters/2027.yaml` bevat wat er op 28 oktober 2026 officieel bekend is:

- Tarieven, algemene heffingskorting, arbeidskorting, ouderenkorting, alleenstaande-ouderenkorting en combinatiekorting: Belastingplan 2027, memorie van toelichting tabel 1 en 2, met de tweede nota van wijziging van 20 oktober 2026 (aanvangspunt toptarief € 80.578, arbeidskorting € 40 minder verhoogd). Afgeleid en zo vermeld: het afbouwpercentage van de algemene heffingskorting (nul bij het aanvangspunt van het toptarief, zoals in eerdere jaren) en de eerste twee knikken van de arbeidskorting (grenzen 2026 × 1,01248, de beperkte indexatie uit de memorie van toelichting).
- Zelfstandigenaftrek € 900, startersaftrek € 10 (afschaffing in 2028), mkb-winstvrijstelling 12,7%.
- Maximaal aftrektarief eigen woning 38,16%: gelijk aan het tarief van de tweede schijf, zoals in 2025 en 2026.
- Overige aftrekposten: kolom 2027 van dezelfde Miljoenennota-tabel.

Nog niet gepubliceerd, dus tijdelijk de bedragen van 2026 met `TODO: bron nodig`: de vier toeslagen, AOW-bedragen, bijstandsnormen, zorgpremie en Zvw-bijdrage, kinderbijslag, pensioenpremie (ABP gaat in 2027 over naar het nieuwe stelsel), eigenwoningforfait en Wet Hillen, en de kortingen voor AOW'ers die werken. `npm run valideer` noemt ze allemaal. De site noemt ze bij de vergelijking.

Wat de site ermee doet: op Jouw situatie staat "Wat verandert er in 2027 voor jou?", bij hetzelfde bruto inkomen (lonen en uitkeringen stijgen meestal ook; dat staat erbij). Er is nog geen kalibratie of bevolking voor 2027, dus geen landelijke doorrekening; `npm run valideer` slaat die voor 2027 over.

Bijwerken: zodra de bedragen definitief zijn (Belastingdienst half december, Dienst Toeslagen en SVB eind november en december), de TODO's invullen, de afgeleide waarden vervangen door de officiële en `status: definitief` zetten. Zie docs/JAARLIJKSE-UPDATE.md.

## Fase 8e: pensioenpremie realistischer (vraag van de eigenaar)

### D-062 Pensioenpremie: zelf invullen, en in de bevolking volgens CBS

Vervangt een deel van D-058. De eigenaar vond "iedere werknemer betaalt de ABP-premie" te grof.

**Calculator.** Je vult je eigen pensioenpremie per maand in, van je loonstrook (standaard 0). Er is geen schatting meer: fondsen verschillen te veel, en het echte bedrag staat op de loonstrook.

**Nagebootste bevolking.** Wie pensioenpremie betaalt en hoeveel, volgt uit CBS 84493NED (2024, posten 1.1 en 11.4.1.1):

- _Wie_: per werknemershuishouden een kans op deelname, passend gemaakt op twee CBS-verdelingen tegelijk: het aandeel werknemershuishoudens met premie per 10%-groep gestandaardiseerd inkomen (van 12% in de laagste tot 94% in de op één na hoogste groep) en per leeftijdsgroep van de hoofdkostwinner (41% onder 25, 89% van 25 tot 65, 45% vanaf 65). Daarna getrokken met een vast zaad, zodat de bevolking reproduceerbaar is.
- _Hoeveel_: een vast deel van het loon, per 10%-groep zo hoog dat premie ÷ al het loon in die groep klopt met CBS (1,0% tot 5,6%). Dat is het gemiddelde over alle fondsen, niet de regeling van één fonds.
- De 10%-groep hangt af van het besteedbaar inkomen en dus van de premie; de kalibratie wisselt daarom drie keer af tussen toekennen en herwegen.

Uitkomst: totaal € 20,8 mld tegen € 21,0 mld bij CBS (geïndexeerd, −1,1%; was +5,2%); deelname per leeftijdsgroep klopt; per 10%-groep wijkt alleen de laagste groep af (16% tegen 12%). Het rapport `docs/kalibratie-2026.md` laat de tabel per groep zien. De voorbeeldhuishoudens in het lab rekenen nog met de ABP-regeling uit `pensioenpremie` in het parameterbestand, als herkenbaar voorbeeld.

Golden-verschil (alleen cijfers die van de bevolking afhangen; voorbeeldhuishoudens niet): belasting in het model € 144,1 → € 145,3 mld (Miljoenennota € 144,7 mld), omdat minder werknemers premie aftrekken; armoede 10,34% → 10,34%, Gini 0,2250 → 0,2254. Saldo vlaktaks € 41,86 → € 41,40 mld, drie schijven € 29,62 → € 29,17 mld, hogere algemene heffingskorting −€ 4,50 → −€ 4,48 mld; de andere voorstellen veranderen minder dan € 0,01 mld. Oplosser: vrijstelling € 27.762 (was € 27.836).

## Fase 9: Belastingplan 2027, twee routes

### D-063 Routes naar een akkoord in de verkiezingsmodule

Vraag van de eigenaar: de twee routes naar een meerderheid voor het Belastingplan 2027 (links PRO en Volt, rechts JA21, BBB en SGP) naast elkaar zetten, zoals bij verkiezingen. De verkiezingsmodule kan dat nu:

- `soort: akkoord` (naast `verkiezing`): de site spreekt van routes en bronnen in plaats van partijen en programma's, en van "geen oordeel" in plaats van "geen stemadvies". `datum` is de stemming.
- `uitleg`: een korte uitleg bovenaan.
- Een basispad in een ander jaar dan de site: dan rekent de site met de parameters van dat jaar op de huidige nagebootste bevolking, zolang dat jaar geen eigen kalibratie heeft. Hier: het voorlopige Belastingplan 2027 (D-061).
- `vierOgen: false`: alleen op besluit van de eigenaar. Gepubliceerde routes hoeven dan geen controleur te hebben; de pagina meldt duidelijk "Niet onafhankelijk gecontroleerd".

Besluiten van de eigenaar (2 november 2026): nu online met aannames van Box1lab, en geen controle door een tweede persoon.

Stand op 2 november: geen akkoord, geen amendementen van deze partijen, en vrijwel geen bedragen. Om de routes gelijk te behandelen, krijgt elke route alleen een vertaling die te herleiden is tot een getal uit de memorie van toelichting:

- **PRO en Volt** ("lasten op arbeid verlagen, vermogen zwaarder belasten"): de extra verhoging van de tarieven in de eerste en tweede schijf voor 2027 gaat niet door (0,57 procentpunt, "besluitvorming 2027", tabel 5 en 6). Zekerheid laag. Effect in het model: −€ 3,1 mld voor de overheid.
- **JA21, BBB en SGP**: de vrijheidsbijdrage van burgers vervalt, dus volledige inflatiecorrectie (factor 1,026 in plaats van 1,01248) op de geïndexeerde bedragen in box 1; en de startersaftrek blijft € 2.123. Zekerheid middel. Effect in het model: −€ 1,2 mld (volgens de memorie van toelichting is de hele vrijheidsbijdrage van burgers € 1,5 mld, inclusief bedragen buiten box 1).
- De dekking (box 2 en 3 bij links, bezuinigingen bij rechts) en de eisen buiten belastingen staan onder "niet doorgerekend". Het saldo voor de overheid is dus zonder dekking; dat staat op de pagina.

Bijwerken: na de amendementen (debat 4 november), een eventueel akkoord en de stemming van 12 november. Als er een akkoord is, kan de "winnende" route worden vervangen door wat er echt is afgesproken, en het basispad door het aangenomen Belastingplan.

## Fase 10: indeling van de site

### D-064 Tabbladen en je situatie altijd in beeld

Vraag van de eigenaar (2 november 2026): de site volgen zoals mensen hem gebruiken. Je vult je situatie in, en bekijkt dan je huidige situatie, de plannen voor volgend jaar en het scenariolab. Je situatie moet daarbij in beeld blijven, zodat duidelijk is dat de uitkomsten daarop gebaseerd zijn. De pagina's waar je rekent en vergelijkt moeten te onderscheiden zijn van de uitleg en "over".

Besluiten van de eigenaar:

- **Menu in twee lagen.** Grote tabbladen voor de pagina's waar je met je situatie rekent: Jouw situatie, de nieuwste echte verkiezing of vergelijking van routes (nu "Belastingplan 2027", uit `menu` in `verkiezing.yaml`) en Scenariolab. Uitleg, Methodiek en Over staan klein rechtsboven, op een telefoon onder "Meer". Een vinkje bij Jouw situatie laat zien dat er een eigen situatie bewaard is.
- **Voorstellen horen bij het Scenariolab**, als tweede keuze ("Zelf bouwen | Kant-en-klare voorstellen"). De adressen blijven gelijk.
- **Je situatie staat op elk tabblad links** (op een telefoon als balk bovenaan): wat er is ingevuld en wat je nu overhoudt, met een knop om het aan te passen. Zonder eigen situatie staat er dat met een voorbeeldhuishouden wordt gerekend.
- **Eén pagina voor volgend jaar**: eerst wat het kabinetsplan voor jou betekent ten opzichte van dit jaar, dan wat de routes daar nog aan veranderen. Op Jouw situatie blijft een korte verwijzing.
- **Een volgende stap** onder de uitkomst op Jouw situatie, en op de home één hoofdknop: "Begin met je situatie".

## Fase 11: verbeteringen na een kritische blik

### D-065 Bedragen 2027: ramen met de wettelijke indexatie

Vraag van de eigenaar (2 november 2026): toeslagen, AOW, bijstand en kinderbijslag stonden voor 2027 op het niveau van 2026. Daardoor leek 2027 voor mensen met toeslagen slechter dan het wordt. Geen extra waarschuwing, wel betere bedragen.

Besluit: wat officieel is, gaat erin; wat nog niet officieel is maar een wettelijke indexatieregel heeft met een bekende factor, wordt geraamd. De bron begint dan met `Raming:` en noemt de berekening. `npm run valideer` toont de ramingen als waarschuwing en de site noemt ze in de notitie bij "Wat verandert er?". Wat geen regel heeft, blijft `TODO: bron nodig` op het niveau van 2026.

Stand op 2 november 2026:

- **Officieel**: minimumloon per 1 januari 2027 (€ 15,29 per uur, referentiemaandloon € 2.385, +2,05%; regeling van 29 oktober 2026), dus drempelinkomen € 30.910. Percentages zorgtoeslag (1,930 / 4,307 / 13,760) en afbouw kindgebonden budget (8,05%) staan in de wettekst per 2027. Vermogensgrens zorgtoeslag en kindgebonden budget: wettekst per 2027 × tabelcorrectiefactor = € 119.122 / € 158.748.
- **Raming uit de begroting**: standaardpremie € 2.277, nominale premie € 2.029, verlaagde Zvw-bijdrage 5,02% (VWS-begroting 2027, tabel 77); maximum bijdrage-inkomen € 82.547 (CPB, MEV 2027). Het model geeft daarmee precies de maximale zorgtoeslag uit de begroting (€ 1.680 en € 3.223); een test controleert dat.
- **Raming met indexatie**: huurtoeslag, kindgebonden budget en kinderbijslag × 1,026 (de tabelcorrectiefactor; de beperking tot 48% uit het Belastingplan geldt alleen voor de inkomstenbelasting). AOW en bijstand: bedragen per 1 juli 2026 + 2,05%; de verhoging per 1 juli 2027 is nog onbekend en zit er niet in.
- **Nog niet**: kinderopvangtoeslag, eigen woning (forfait), arbeids- en combinatiekorting voor AOW'ers, pensioenpremie ABP.

Gevolg: bij hetzelfde bruto loon gaan toeslagen en de zorgpremie omhoog. Het voorbeeldhuishouden (€ 3.200 per maand, huur € 850) houdt in 2027 € 33 per maand meer over in plaats van € 8. De notitie bij de vergelijking zegt nu dat loon, pensioen en WW gelijk blijven en dat AOW, bijstand, kinderbijslag en toeslagen meegaan met de gewone verhoging.

Bijwerken: zorgpremies (12 november), standaardpremie (november), huurtoeslag (Staatscourant, eind november), AOW, bijstand, kinderbijslag en kindgebonden budget (december).

### D-066 Wie de site gebruikt: telefoon, weinig tijd, voorbeeld en delen

Besluiten van de eigenaar (2 november 2026) na een kritische blik op wie de site gebruikt. De meeste bezoekers komen via nieuws of sociale media op een telefoon en willen snel weten wat iets voor hen betekent.

- **Uitkomst in beeld op een telefoon.** Op Jouw situatie staat het formulier boven de uitkomst. Zolang de uitkomst onder het scherm ligt, staat onderaan een balk met wat je overhoudt en een knop "Bekijk". Op een smal scherm staat de vraag boven het invulveld.
- **Het voorbeeld is modaal en heet zo.** Het voorbeeld is een alleenstaande met een modaal inkomen (`loon.modaal` in het parameterbestand, CPB, per jaar inclusief vakantiegeld; in het formulier als maandloon met het vinkje vakantiegeld), die huurt. Zolang je niets hebt aangepast, staat er "Dit is een voorbeeld" en "In dit voorbeeld houd je". "Wis mijn gegevens" zet het voorbeeld terug.
- **Een eigen deelplaatje en een deelknop** voor de pagina van een echte verkiezing of het Belastingplan, en een deelknop bij elk voorstel. De knop deelt alleen de link; wat je invult staat daar niet in.
- **Titels zoals mensen zoeken**: "Belastingplan 2027: wat betekent het voor jou?", "Netto inkomen, belasting en toeslagen berekenen", "Scenariolab: speel minister van Financiën".
- **Jouw situatie laadt de bevolking niet meer.** "Je plek in Nederland" gebruikt een verdeling in duizend stukken die tijdens de build wordt gemaakt (`verdeling` in de engine, `plekGrenzen` in `site/src/lib/basis.ts`), tot op 0,1 procentpunt gelijk aan de berekening op de hele bevolking. Dat scheelt op die pagina ruim 1 MB aan data en de rekenwerker. Het lab laadt de bevolking nog wel.

Niet gedaan, op besluit van de eigenaar: een waarschuwing bij de uitkomst voor 2027 (in plaats daarvan betere bedragen, D-065), een andere manier om fouten te melden, meer tekst op de pagina Over en uitleg bij moeilijke woorden.

## Fase 12: vlaktaks als voorbeeld

### D-067 Vlaktaks 35% boven € 24.000

Besluit van de eigenaar (2 november 2026): het voorbeeld van een vlaktaks wordt 35% boven een belastingvrije voet van € 24.000 per persoon, in plaats van 40% boven € 18.000. De rest blijft gelijk: alle heffingskortingen, de hypotheekrenteaftrek, het forfait, de overige aftrekposten en alle toeslagen vervallen.

- Nieuw adres `/voorstellen/vlaktaks-35`; het oude adres `/voorstellen/vlaktaks-40` stuurt door (`redirects` in `site/astro.config.mjs`), zodat gedeelde links blijven werken.
- `npm run vergelijk` vergelijkt de vlaktaks niet meer met het prototype; dat had 40% boven € 18.000.

Golden-verschil: alleen de vlaktaks en de oplosser veranderen.

|                         | 40% boven € 18.000 | 35% boven € 24.000 |
| ----------------------- | ------------------ | ------------------ |
| Saldo voor de overheid  | +€ 41,40 mld       | −€ 1,66 mld        |
| Armoede (personen)      | 19,6%              | 15,5%              |
| Gini                    | 0,271              | 0,274              |
| Achteruit (> 5% / 1–5%) | 71,2% / 12,4%      | 32,3% / 15,8%      |
| Minder dan 1% verschil  | 4,3%               | 10,8%              |
| Vooruit (1–5% / > 5%)   | 6,1% / 6,1%        | 15,9% / 25,2%      |

De oplosser maakt de vlaktaks budgetneutraal: via de vrijstelling € 23.555 (was € 27.762), of via de tarieven × 1,014 (was × 0,742).

## Fase 13: de top van de inkomensverdeling

### D-068 Topinkomens volgens CBS

Vraag van de eigenaar (2 november 2026): met 80% belasting boven € 100.000 ging de hoogste inkomensgroep er in het model op vooruit. De formules klopten; de vraag was of de top van de bevolking klopt.

**Wat we vonden.** De inkomensposities in een CBS-cel lagen vast ((j + 0,5) / n). In een cel van 50 huishoudens is de hoogste positie het 99e percentiel, dus de top werd afgekapt: het hoogste inkomen was € 254.000. Vergeleken met CBS 83931NED (personen naar persoonlijk bruto inkomen, 2024), met de werkgeverslasten erbij zoals CBS die meetelt:

| Persoonlijk bruto inkomen (CBS-begrip, 2024) | CBS       | Model vóór | Model na    |
| -------------------------------------------- | --------- | ---------- | ----------- |
| € 100.000–200.000: personen                  | 1.219.900 | 1.287.400  | 1.219.900   |
| € 200.000 of meer: personen                  | 149.500   | 122.400    | 149.500     |
| € 200.000 of meer: gemiddeld                 | € 311.100 | € 226.700  | € 311.100   |
| Hoogste inkomen in de bevolking (2026)       |           | € 254.000  | € 1.575.000 |

**Wat we doen.**

- Werkenden met een inkomen boven € 150.000 (2026) vervangen we door extra huishoudens per cel waarvan het inkomen van de hoofdverdiener een Pareto-verdeling volgt. De staart is verdeeld in acht stukken die naar boven steeds half zo groot worden; elk huishouden krijgt het gemiddelde inkomen van zijn stuk, zodat het totale inkomen in de staart behouden blijft. De gewone huishoudens blijven verder precies gelijk (eigen toevalsreeks voor de staart).
- Alfa 2,6: dan is het gemiddelde boven € 200.000 vóór de herweging € 314.500 (CBS € 311.100); 2,5 en 2,7 zitten verder af.
- De herweging stemt nu ook af op het aantal personen in beide klassen, het totale inkomen boven € 200.000 en de totale winst van zelfstandigen (CBS 84493NED, post 2.1; die stond er al als controle). Zonder dat laatste doel kwam de winst 18% te hoog uit, door de hoge winsten in de staart.
- Werkgeverslasten om het model met CBS te vergelijken: premies 2024 19,47% tot € 71.624 (CPB MEV 2027, bijlage 17) en pensioenpremie werkgever 1,68 × werknemer (CBS 84494NED). Ter controle: de sociale lasten van werkgevers zonder pensioen zijn volgens CBS 15,8% van het loon; dat past bij 19,47% met een maximum.

**Niet aangepast.** Onder € 50.000 wijkt de verdeling van personen af van CBS (minder mensen onder € 10.000, meer tussen € 20.000 en € 40.000): bijbaantjes van 15- tot 18-jarigen en kleine inkomens van partners zitten niet in het model. De verdeling van huishoudens (de decielgrenzen van het besteedbaar inkomen) klopt wel; voor belasting en toeslagen maakt dit weinig uit.

**Gevolg.** Box 1 levert in het model € 149,9 mld op (was € 145,3 mld). Dat is 93% van de CBS-belasting van huishoudens over alle boxen (€ 160,6 mld; box 2 en 3 zitten niet in het model, dus lager hoort zo) en 104% van de Miljoenennota-opbrengst voor box 1 en 2 samen (kasbasis). De twee controles liggen ongeveer € 10 mld uit elkaar; het model zit ertussen. Gini 0,225 → 0,233, armoede 10,3% → 10,2%.

Golden-verschil: alle cijfers die van de bevolking afhangen, niet de voorbeeldhuishoudens. Saldo vlaktaks −€ 1,66 → −€ 2,84 mld (de hoogste inkomens profiteren meer van 35%); de andere voorstellen veranderen minder dan € 0,1 mld. Oplosser: vrijstelling € 23.555 → € 23.246, tarieven × 1,014 → × 1,024. Het scenario van de eigenaar (vlaktaks met 30% tot € 100.000 en 80% daarboven): hoogste groep +4,7% → +0,5%, saldo −€ 0,9 → +€ 3,4 mld. De hoogste groep gaat er gemiddeld nog net op vooruit, omdat de meeste mensen daarin tweeverdieners zijn. Wie alleen verdient, gaat er boven ongeveer € 165.000 op achteruit; een tweeverdiener met zo'n inkomen kan er nog op vooruitgaan als de partner onder € 100.000 verdient.

**Correctie (2 november 2026).** In de eerste versie van deze beslissing en in de changelog stonden cijfers van een tussenversie van de bevolking, van vóór de herweging op de winst van zelfstandigen: saldo vlaktaks −€ 3,14 mld, drie schijven € 28,93 mld, vrijstelling € 23.167, het scenario van de eigenaar +0,4% en +€ 3,2 mld, en de grens van € 155.000. De cijfers hierboven komen uit de bevolking die in de site zit (golden-bestand).

## Fase 14: nieuw uiterlijk

### D-069 Stijl "Papier", groen voor vooruit en rood voor achteruit

De eigenaar vond het uiterlijk te veel een dashboard en wilde iets in de richting van De Correspondent. Drie richtingen zijn op de echte pagina's vergeleken, licht en donker, op telefoon en computer: "Krant" (wit, zwart, alles serif, alleen lijnen), "Papier" en "Data" (schreefloos, dikke zwarte lijnen, markeerstift). De eigenaar koos Papier.

**Papier.** Warm gebroken wit papier (`#f6f2ea`) met vlakken zonder rand en een zachte schaduw; in donkere modus een warm donkergrijs (`#1a1814`) in plaats van koud blauwgrijs. Koppen, inleidingen, de kernzin en grote getallen in Source Serif 4; de rest in Inter. Inter vervangt ook IBM Plex Mono voor getallen, met `tabular-nums` zodat kolommen recht blijven. Knoppen in donker inktblauw (`#26365e`), dat niet botst met rood en groen. De grootte van de paginakop en de inleiding staat nu één keer in `global.css` in plaats van per pagina. Lettertypen blijven lokaal via `@fontsource` (D-004), geen externe dienst.

**Groen en rood.** Op verzoek van de eigenaar is groen erop vooruit en rood erop achteruit. Dat wijkt af van HANDOFF §7 ("nooit rood/groen") en vervangt de kleuren van D-030; de reden in de handoff was kleurenblindheid. Daarom:

- Het rood is donker en het groen lichter, zodat ze ook in helderheid verschillen. Gecontroleerd met de dataviz-validator (simulatie Machado 2009): de polen verschillen bij rood-groenblindheid ΔE 11,1 (licht, `#a82418` en `#169065`) en 12,6 (donker, `#d95544` en `#58c295`); doel ≥ 8. Bij normaal zicht ΔE 28,6 en 29,1.
- De vijf klassen (verlies groot, verlies, ~0, winst, winst groot) zijn per modus nagerekend: de kleinste afstand tussen buren is ΔE 10,4 (licht) en 8,7 (donker) bij kleurenblindheid, 17,2 en 17,8 bij normaal zicht. Het neutrale midden is grijs en de tussentinten zijn lichter (licht) of donkerder (donker) dan de polen, zoals bij een tweezijdige schaal hoort.
- Het groen in donkere modus is iets lichter dan de helderheidsband die de validator voor gewone categorieën aanhoudt (0,74 tegen 0,67). Een donkerder groen zou dichter bij het rood komen voor kleurenblinde lezers; dat weegt zwaarder.
- Kleur is nooit het enige signaal: bedragen hebben een plus- of minteken, grafieken hebben een tabelweergave en de tekst noemt "erop vooruit" of "erop achteruit".
- Tekst in groen en rood heeft eigen tokens met een contrast van minstens 5,3:1 op alle achtergronden (WCAG AA). Gedempte tekst haalt minstens 4,9:1.
- Lijnen die niet goed of slecht zijn (zoals de marginale druk) zijn inktblauw, nooit rood of groen.

Ook aangepast: de deelafbeeldingen (kleuren en lettertypen), het favicon en de kleur van de browserbalk (licht en donker). In het `[data-theme="dark"]`-blok ontbraken `--gain-tekst` en `--loss-tekst`; die staan er nu wel.

## Fase 15: Belastingplan 2027 na de aanpassingen van 3 november

### D-070 Stap 1 per onderdeel en een derde route

Voorstellen 8, 9 en 10 van 2 november 2026; de eigenaar vroeg ze bij te werken met het nieuws van 3 november.

**Stap 1 per onderdeel.** Stap 1 liet alleen het totaal zien, waardoor niet te zien was wat er in het plan van het kabinet zit. Nu staat eronder "Waar komt het verschil vandaan?": per onderdeel van de regels (tarieven en schijven, algemene heffingskorting, arbeidskorting, ouderenkorting, combinatiekorting, eigen woning, zelfstandigenaftrek, pensioenpremie, zorgpremie, toeslagen, kinderbijslag, AOW en bijstand, overig) wat het voor dit huishouden doet. De onderdelen van het nieuwe jaar worden in vaste volgorde één voor één overgenomen (`jaarovergangPerOnderdeel` in de engine); zo tellen ze precies op tot het totaal. De volgorde bepaalt de verdeling een beetje (een hogere schijfgrens is meer waard bij een hoger tarief), net als bij de maatregelen van een route. Het gaat om onderdelen van de regels, niet om politieke maatregelen: de vrijheidsbijdrage zit bijvoorbeeld verspreid over de schijven en de kortingen.

**Derde route: het kabinet met ChristenUnie en 50PLUS.** Op 3 november stuurde het kabinet de Kamerbrief "Aanpassingen Belastingplan en box 3" (2026D55029). Met ChristenUnie, 50PLUS en de Groep Markuszower lijkt een meerderheid in de Tweede Kamer mogelijk. De route heeft twee maatregelen:

- Het gewijzigde amendement Grinwis en Van Brenk (37 022, nr. 27), waar het kabinet oordeel Kamer aan geeft: tarief eerste en tweede schijf −0,14 procentpunt, de verlaging van de ouderenkorting met € 100 vervalt, en de drie bedragen van de arbeidskorting worden € 116 lager (verhoging € 17 in plaats van € 133). Het eerste percentage van de arbeidskorting volgt uit het lagere bedrag bij de eerste knik (1.026 / 12.114 = 8,47%); de andere percentages blijven gelijk. Zekerheid hoog. In het model kost het amendement € 0,06 mld; de indieners ramen € 5 miljoen opbrengst. Het maximale aftrektarief van de eigen woning laten we op 38,16%; het amendement noemt het niet.
- € 347 miljoen extra koopkracht waarmee de vrijheidsbijdrage in 2027 "effectief teniet" wordt gedaan, ingevuld met de tabelcorrectiefactor. De Kamer kiest de precieze invulling nog. Aanname: alle geïndexeerde bedragen in box 1 × 1,00396, de factor waarbij het model precies € 347 miljoen kost (ongeveer 30% van de volledige correctie × 1,013353 uit de route van JA21, BBB en SGP). Zekerheid laag.

Samen: saldo −€ 0,41 mld; de laagste inkomensgroep −0,03% (minder arbeidskorting), de andere groepen +0,04% tot +0,22%. De twee andere routes blijven, met een bijgewerkte uitleg. Box 3 (uitstel naar 2029, geen lagere vrijstelling), box 2, de aftrek voor specifieke zorgkosten en de btw op sierteelt staan bij "niet meegenomen".

Het basispad blijft het plan zoals ingediend met de tweede nota van wijziging: de aanpassingen van 3 november zijn nog geen wettekst. Na de stemming van 12 november wordt het basispad wat is aangenomen.

## Fase 16: scenariolab

### D-071 Basisinkomen, negatieve belasting en een rustiger begin

Voorstellen 1, 2 en 14 van 2 november 2026. De eigenaar vroeg het basisinkomen zo simpel mogelijk te houden; geen voorbeelden in de galerij en geen uitlegartikel (3 viel af).

**Negatieve belasting** (`box1.negatieveBelasting`, standaard uit). Aan: de belasting kan negatief worden. Onder de vrijstelling is de heffing negatief tegen het tarief van de eerste schijf boven de vrijstelling, en heffingskortingen die hoger zijn dan de heffing worden uitbetaald. Met de vlaktaks (35% boven € 24.000) is dat precies de negatieve inkomstenbelasting van Friedman: wie niets verdient krijgt € 8.400 per jaar, aflopend tot nul bij € 24.000. Met de huidige regels is het een uitbetaalbare heffingskorting. Het geldt per persoon, zoals de inkomstenbelasting, dus ook voor een partner zonder inkomen en voor meerderjarige kinderen. Bijstand en AOW zijn netto gekoppeld (knoppen), dus wat zij uitbetaald krijgen gaat van hun uitkering af. `brutoVoorNetto` ging ervan uit dat belasting nooit negatief is; nu zoekt het vanaf 0 en geeft 0 als bruto 0 al genoeg netto oplevert.

**Basisinkomen** (`basisinkomen.perVolwassenePerMaand`, standaard 0). Eén knop. Het bedrag is onbelast, gaat naar elke volwassene in het huishouden (ook meerderjarige kinderen) en komt in plaats van (een deel van) de bijstand en de AOW: die gaan zoveel omlaag dat het netto inkomen van de ontvanger na belasting en Zvw-bijdrage met het basisinkomen daalt, maar niet verder dan de hele uitkering. Voor de toeslagen telt dan het oorspronkelijke inkomen, zodat iemand in de bijstand of met alleen AOW er niet op vooruit of achteruit gaat zolang het basisinkomen lager is dan de uitkering. WW en WIA blijven, net als toeslagen, kinderbijslag en heffingskortingen; die kun je met de bestaande knoppen lager zetten. Het overheidssaldo heeft een eigen post "Basisinkomen"; wat de uitkeringen minder kosten staat bij "Uitkeringen en AOW".

Ter controle: € 1.000 per maand met één tarief van 50% en zonder algemene en arbeidskorting kost per saldo € 0,1 mld (basisinkomen −€ 175,2 mld, uitkeringen +€ 50,8 mld, box 1 +€ 108,9 mld, eigen woning +€ 15,7 mld). Het model rekent statisch: of mensen stoppen of beginnen met werken zit er niet in, en bij een basisinkomen is dat juist de kern van de discussie. De knop voor het gedragseffect gaat alleen over werkenden die meer of minder uren maken.

**Rustiger begin.** Zolang er niets veranderd is, toont het lab alleen de kernzin, een blok "Begin bij een voorstel" met de voorstellen en de grafieken van netto inkomen en marginale druk. De blokken met effecten (allemaal nul) verschijnen zodra je iets verandert.

Golden: alleen de nieuwe post `basisinkomen` (0) in elk scenario; verder geen verschil. Modelversie 0.4.0.

## Fase 17: wat als

### D-072 "Wat als…?" op Jouw situatie

Voorstel 13 van 2 november 2026. Onder "Van bruto naar netto" staat een blok met veranderingen in je eigen situatie en wat je dan per maand meer of minder overhoudt, met hoeveel daarvan door belasting en premies en hoeveel door toeslagen en kinderbijslag komt. Alleen andere invoer, dezelfde rekenregels (`watAls` in de engine):

- **€ 100 per maand meer bruto loon** (bij een jaarbedrag € 1.200; bij een zzp'er € 1.200 meer winst). Met vakantiegeld als dat zo is ingevuld.
- **Een dag minder werken**: inkomen, bonus en eigen pensioenpremie 20% lager (4 in plaats van 5 dagen). Alleen bij loondienst en zzp. Met een werkende partner ook "je partner werkt een dag minder".
- **Samenwonen met iemand met een modaal inkomen** (alleen zonder partner): het huishouden met partner, vergeleken met jouw huishouden plus de partner alleen zonder eigen woonlasten. Zo zie je vooral wat er met de toeslagen gebeurt; zonder toeslagen is het vaak € 0. De partner is jonger dan de AOW-leeftijd.
- **Een kind erbij**: een baby zonder kinderopvang. De kosten van het kind zelf zitten er niet in.

Verschillen onder € 1 per maand tonen we als € 0.

## Fase 18: box 3

### D-073 Box 3 in de berekening en vermogen in de bevolking

Voorstellen 11 en 12 van 2 november 2026; de eigenaar gaf toestemming voor uitbreiding naar box 3 (HANDOFF §10).

**Regels** (`regels/box3.ts`). Het forfaitaire stelsel: een vast rendement per soort vermogen (banktegoeden, overige bezittingen, schulden boven de drempel), over het deel van de rendementsgrondslag boven het heffingsvrij vermogen, tegen 36%. Heffingsvrij vermogen en schuldendrempel per persoon, dubbel voor partners; voor partners maakt de verdeling niet uit, want het tarief is vlak. Getest met het rekenvoorbeeld van de Belastingdienst (alleenstaand, € 150.000 spaargeld: grondslag € 90.643, belasting € 417). Niet in het model: de tegenbewijsregeling (wie een lager werkelijk rendement had, betaalt minder) en box 3-vermogen van meerderjarige kinderen.

- 2026: Belastingdienst, rekenhulp voorlopige aanslag 2026 (heffingsvrij € 59.357, drempel € 3.800, 1,28% / 6,00% / 2,70%; de percentages voor bank en schulden zijn voorlopig).
- 2027: heffingsvrij € 60.098 (€ 59.357 × 1,01248, de beperkte inflatiecorrectie; de voorgestelde verlaging naar € 30.846 gaat volgens de Kamerbrief van 3 november niet door), overige bezittingen 6,37% (Rendement, januari 2026; geen officiële bron gevonden, wel overal hetzelfde getal). Bank, schulden en drempel geraamd op 2026.

**In de berekening.** De box 3-belasting staat apart in het resultaat (`box3`) en gaat af van het besteedbaar inkomen. Het voordeel uit sparen en beleggen telt mee in het toetsingsinkomen van de toeslagen, want dat is het verzamelinkomen. De vermogensgrens van de toeslagen gaat over de rendementsgrondslag. Niet: de afbouw van de ouderenkorting over het verzamelinkomen (die rekent het model alleen over box 1). In het overheidssaldo een eigen post "Box 3: sparen en beleggen". Bij "Wat verandert er in 2027" een eigen onderdeel "Box 3".

**Invoer.** Het veld "Spaargeld en beleggingen" is gesplitst in spaargeld, beleggingen en tweede woning, en schulden zonder hypotheek (met een studieschuld). Bewaarde situaties blijven werken: de nieuwe velden zijn standaard 0.

**Vermogen in de bevolking** (`scripts/populatie/vermogen.ts`). Uit CBS 83834NED (stand 1 januari 2025, voorlopig): per 10%-groep gestandaardiseerd inkomen en per leeftijdsgroep van de hoofdkostwinner hoeveel huishoudens elk bestanddeel hebben, het totaal, en het gemiddelde en de mediaan onder wie het heeft. Per huishouden en bestanddeel:

- de kans dat het er is: kans in de 10%-groep × kans in de leeftijdsgroep ÷ kans voor iedereen;
- het bedrag: lognormaal, met mediaan 10%-groep × leeftijdsgroep ÷ iedereen, en de spreiding die bij gemiddelde en mediaan van de 10%-groep past;
- daarna per 10%-groep geschaald op het CBS-totaal.

Banktegoeden zijn bank- en spaartegoeden; overige bezittingen zijn effecten, onroerend goed behalve de eigen woning en overige bezittingen; schulden zijn studieschulden en overige schulden. Ondernemingsvermogen (box 1) en aanmerkelijk belang (box 2) tellen niet mee. Niet geïndexeerd naar 2026.

Het toekennen gebeurt in dezelfde rondes als de pensioenpremie (de 10%-groep hangt af van de gewichten), en nog één keer met de gewichten na herwegen. Omdat de grote vermogens zwaar tellen, schoof het totaal van de overige bezittingen bij het herwegen toch nog 10% weg. Daarom zijn twee marges toegevoegd: het totaal van de banktegoeden en van de overige bezittingen (CBS). Na herweging kloppen beide; de schulden zitten 0,3% hoger.

**Gevolg.** Box 3 levert in het model € 9,5 mld op, betaald door 2,2 miljoen huishoudens; de raming voor 2026 is € 10,5 mld. Lager hoort zo: geen tegenbewijsregeling, vermogen van een jaar eerder en geen vermogen buiten particuliere huishoudens. Box 1 € 149,9 → € 149,5 mld. Armoede 10,2% → 10,3%, Gini 0,233 → 0,232 (box 3 gaat nu af van het besteedbaar inkomen; de mediaan daalt van € 37.516 naar € 37.221). Vóór de herweging zitten de toeslagen nu dichter bij Dienst Toeslagen, omdat de vermogensgrens werkt (uitgaven huurtoeslag vóór herweging +36% → +17%).

Golden-verschil: alle cijfers die van de bevolking afhangen, plus een nieuwe post `box3` (0 in de bestaande voorstellen). Saldo vlaktaks −€ 2,84 → −€ 2,50 mld, drie schijven € 29,19 → € 29,84 mld, zonder hypotheekrenteaftrek € 7,90 → € 7,99 mld, algemene heffingskorting + € 500 −€ 4,49 → −€ 4,57 mld; de andere voorstellen veranderen minder dan € 0,15 mld. Het verschil komt van het opnieuw herwegen met de vermogensgrens van de toeslagen en de twee nieuwe marges. Modelversie 0.5.0.

## Fase 19: loonstrook

### D-074 Netto maandloon, vakantiegeld en 13e maand apart

Wens van de eigenaar (4 november 2026): vakantiegeld en 13e maand uit het netto bedrag halen en apart laten zien, zodat bezoekers de uitkomst kunnen vergelijken met hun loonstrook.

Een kaart "Klopt het met je loonstrook?" op Jouw situatie, per werknemer of uitkeringsgerechtigde (werknemersverzekering) die een bedrag per maand invulde (`loonstrook.ts`). Per maand: bruto, loonheffing, pensioenpremie en netto. Per jaar apart: vakantiegeld, 13e maand en bonus, bruto en netto.

- **Rekenwijze.** De loonheffing gaat over het hele jaar, zoals de aangifte en de rest van het model. Het netto maandloon is een twaalfde van het netto jaarloon zonder extra's. Elke extra levert op wat het netto jaarinkomen erdoor stijgt, in de volgorde vakantiegeld, 13e maand, bonus. Samen is dat precies het netto inkomen uit werk van het model. De werkgever houdt over extra's het tarief voor bijzondere beloningen in, dat op hetzelfde neerkomt (de belasting over het laatste stuk jaarloon, met de afbouw van de kortingen). Daarom kan een echte loonstrook een paar tientjes afwijken; dat staat erbij.
- **Wat er niet op staat.** De combinatiekorting en de hypotheekrenteaftrek (die komen via de aangifte of een voorlopige aanslag), toeslagen en de nominale zorgpremie. De inkomensafhankelijke bijdrage Zvw betaalt de werkgever, die staat ook in het model niet bij werknemers.
- **Bedrag per jaar.** Wie het loon per jaar invult, krijgt geen loonstrook: dan weten we niet wat erin zit. De kaart vraagt dan om het bedrag per maand.
- **Bovenaan** blijft het gemiddelde besteedbaar inkomen per maand staan, omdat alle vergelijkingen op de site daarover gaan. De kaart legt uit dat dat een gemiddelde is.
- **Beknopt (later op 4 november, wens van de eigenaar).** De aparte kaart is vervangen door een rij kleine vakjes direct onder de zin bovenaan: per maand, vakantiegeld, 13e maand en bonus, elk met bruto boven en netto (groot) onder. Ook de regel uitleg is weg (wens van de eigenaar); de vakjes verdelen de hele breedte, net als de kerngetallen eronder. De loonheffing per maand en de uitleg over bijzondere beloningen staan er niet meer bij.

Geen verandering in de rekenregels, dus geen nieuwe modelversie en geen golden-verschil.

## Fase 20: hypotheekrente per maand

### D-075 Hypotheekrente per maand, met een rekenhulp

Wens van de eigenaar (4 november 2026): mensen weten hun maandbedrag beter dan de rente per jaar, en zien vaak alleen het totaal dat ze aan de bank betalen, rente plus aflossing.

- **Per maand.** Het veld vraagt de hypotheekrente per maand. De invoer bewaart nog steeds de rente per jaar (`hypotheekrente`), zodat bewaarde situaties, links en de rekenkern niet veranderen; het formulier rekent om.
- **Rekenhulp.** Een rekenmachine-knop naast het veld opent een klein venster voor wie alleen het totale maandbedrag kent (wens van de eigenaar: een icoontje in plaats van een uitklapblok, zodat het formulier kort blijft). Omdat een knop met alleen een icoon minder opvalt, zegt de hint bij het veld dat je erop kunt klikken. Het venster sluit met Escape, de sluitknop of een klik ernaast; de focus gaat terug naar de knop. Uit dat totaal alleen is de rente niet te halen: het deel rente hangt af van de schuld, de rente en de looptijd. Daarom vraagt de hulp wat mensen wel weten of makkelijk vinden: de hypotheek die nog openstaat (in de app van de bank) en het rentepercentage (in het contract of de app). Rente per maand = schuld × rente ÷ 12 (`renteUitHypotheek`). Dat is de rente van deze maand; door aflossen is het jaargemiddelde iets lager, aan het begin van een annuïteit van 30 jaar tegen 4% ongeveer 1%, tegen het eind meer. De hulp wijst ook op de bank-app (die het maandbedrag vaak al splitst) en de jaaropgave (betaalde rente vorig jaar ÷ 12). Meer leningdelen: per deel uitrekenen en optellen.
- De bezoeker neemt de uitkomst over met de knop "Gebruik € … per maand"; het veld verandert niet stilletjes. Schuld en percentage worden niet bewaard.
- De notitie over de hypotheekrenteaftrek noemt nu eerst het bedrag per maand.

Geen andere rekenregels, geen nieuwe modelversie, geen golden-verschil.

## Fase 21: box 3 apart van wat je overhoudt

### D-076 Het bedrag bovenaan zonder box 3

Wens van de eigenaar (4 november 2026): mensen zien het forfaitaire rendement in box 3 niet als geld dat ze op hun rekening krijgen en kunnen uitgeven. Het bedrag dat ze bovenaan Jouw situatie zien, moet daar dus niet van afhangen.

- Het rendement telde al nergens als inkomen (D-073); alleen de box 3-belasting ging af van het besteedbaar inkomen. Wie spaargeld invulde, zag het bedrag bovenaan dalen, zonder dat er iets tegenover stond.
- Nieuw: `overVanInkomen(r)` = besteedbaar inkomen zonder de box 3-belasting. Dat staat bovenaan Jouw situatie, in de balk onderaan op een telefoon, in de kolom "Gerekend met jouw situatie" en als eind van de waterval. Daaronder staat de box 3-belasting per jaar, sinds fase 24 als eigen vakje naast de loonstrookvakjes (zonder uitlegregel). De effectieve druk (belasting min toeslagen als deel van het bruto inkomen) telt box 3 ook niet meer mee.
- Ongewijzigd: `besteedbaar` in de engine. Verschillen tussen voorstellen, jaren en de wat-als-vragen, de bevolking (armoede, Gini, inkomensgroepen) en "je plek in Nederland" rekenen met de box 3-belasting erbij, anders zou een voorstel voor box 3 voor niemand iets veranderen.
- Ook ongewijzigd: het voordeel uit box 3 telt mee in het toetsingsinkomen van de toeslagen. Zo rekent Dienst Toeslagen echt, en de toeslag die je krijgt, staat wel op je rekening.

Geen andere rekenregels, geen nieuwe modelversie, geen golden-verschil.

## Fase 22: situatie onthouden

### D-077 Standaard onthouden op dit apparaat

Besluit van de eigenaar (4 november 2026): wat bezoekers invullen, moet er de volgende keer nog staan, ook na het sluiten van het tabblad. Dit vervangt het deel van D-052 waarin langer bewaren alleen op verzoek was.

- "Onthoud op dit apparaat, ook als ik het tabblad sluit" staat nu standaard aan. De situatie gaat dan in `localStorage` (en, zoals eerst, in `sessionStorage`). Wie het uitzet, bewaart alleen voor het tabblad; die keuze geldt zolang het tabblad openstaat.
- Ongewijzigd: het voorbeeld waarmee het formulier start, bewaren we pas als je iets verandert. "Wis mijn gegevens" haalt alles weg; daarna staat het vinkje weer aan, maar er wordt pas weer iets bewaard als je iets invult.
- Privacy: er gaat nog steeds niets naar een server, en de gegevens zijn alleen voor de bezoeker zelf, om een dienst te leveren waar die om vraagt (het formulier invullen). Dat is functionele opslag, dus geen toestemmingsbanner nodig. De privacytekst bij het formulier en op de pagina Over noemt het onthouden, en wat je doet op een gedeelde computer.

## Fase 25: van bruto naar wat je overhoudt

### D-078 Eén regel boven de zin bovenaan

Wens van de eigenaar (4 november 2026): bovenaan ook het bruto inkomen per jaar en de belasting, in de volgorde bruto, belasting, netto.

Boven "Je houdt € … per maand over" staan kleiner twee of drie korte zinnen: "Je bruto inkomen is € … per jaar. Je betaalt € … belasting en € … voor de zorgverzekering per jaar." Pensioenpremie komt in de tweede zin als die er is; toeslagen en kinderbijslag (en in een scenario het basisinkomen) in een derde zin, "Je krijgt € … aan toeslagen en kinderbijslag." Samen tellen ze op tot het jaarbedrag in de zin eronder (op afronding na). De zorgpremie stond er eerst ook in; die is eruit gehaald (D-079). Lage inkomens: onder de belastingvrije voet staat er "Je betaalt geen belasting.", zonder kinderen "aan toeslagen" in plaats van "aan toeslagen en kinderbijslag", de waterval laat een belastingstap van € 0 weg, en een negatieve effectieve druk krijgt de uitleg "je krijgt meer aan toeslagen dan je aan belasting betaalt". Op verzoek van de eigenaar heet het "belasting": de inkomstenbelasting met de premies volksverzekeringen (op de loonstrook samen de loonheffing), plus de inkomensafhankelijke bijdrage Zvw voor wie die zelf betaalt. De box 3-belasting staat er niet in; die heeft een eigen vakje (D-076).

### D-079 Zorgpremie niet van het bedrag bovenaan

Besluit van de eigenaar (4 november 2026): de nominale premie van de zorgverzekering is geen belasting en hoort niet in het bedrag bovenaan.

- `overVanInkomen` telt de zorgpremie er weer bij: het bedrag bovenaan is nu wat er op je rekening komt (netto inkomen, toeslagen en kinderbijslag). De premie betaal je daar nog van, net als huur en kinderopvang; dat staat bij de waterval en op Methodiek. De waterval heeft geen stap "Premie zorgverzekering" meer, en de effectieve druk telt de premie niet mee.
- De zorgtoeslag blijft erin: die komt echt op je rekening. Daardoor is het bedrag bovenaan voor iedereen ongeveer € 157 per maand per volwassene hoger dan het besteedbaar inkomen.
- Ongewijzigd: `besteedbaar` in de engine trekt de premie wel af, zoals het CBS. Daarmee rekenen de verschillen tussen voorstellen (de premie is in elk scenario gelijk, dus daar verandert niets), de bevolkingscijfers, de armoedegrens en "je plek in Nederland".

## Fase 27: wie betaalt de belasting?

### D-080 Grafiek box 1 en box 3 per inkomensgroep

Wens van de eigenaar (4 november 2026): een staafgrafiek met horizontaal de inkomensgroepen en per staaf box 1 en box 3 in twee kleuren.

- **Plek:** in het Scenariolab, onder "Netto inkomen en marginale druk" (eerst als aparte uitlegpagina gebouwd; de eigenaar wil het bij de andere grafieken in het lab). Zonder wijzigingen toont de grafiek de huidige verdeling; in een scenario de verdeling in het scenario, met per groep een streepje voor hoe het nu is. De rekenwerker stuurt `belastingPerDeciel` mee voor de basis en voor elk scenario; in een scenario blijven de groepen die van nu, net als bij de andere effecten per groep.
- **Groepen:** tien even grote groepen (decielen), zoals overal op de site; percentielen geven honderd onleesbare staven.
- **Hoogte:** het deel van alle belasting in box 1 en box 3 samen, zodat alle staven samen 100% zijn. Bedragen (€ mld en gemiddeld per huishouden) staan bij aanwijzen en in de tabel.
- **Box 3 apart:** box 3 is ongeveer 6% van het totaal en is in de gestapelde staven bijna onzichtbaar. Eerst stond eronder een tweede grafiek met alleen box 3; op verzoek van de eigenaar is dat één grafiek met vinkjes voor box 1 en box 3. De staven zijn het deel van de belasting in de boxen die aan staan (box 3 alleen: het deel van alle box 3-belasting). Het laatste vinkje kan niet uit.
- **Box 1** is de inkomstenbelasting met de premies volksverzekeringen, na heffingskortingen (`Resultaat.belasting`), ook van meerderjarige kinderen. Niet: Zvw-bijdrage, toeslagen, btw, box 2.
- **Indeling zonder box 3-belasting.** Met de gewone decielen (`Basis.decielen`) betaalt groep 1 € 2,4 mld box 3, een kwart van alle box 3-belasting: wie veel vermogen en weinig inkomen heeft, valt juist door de box 3-belasting in de laagste groep, omdat het rendement niet als inkomen telt en de belasting wel (D-073, D-076). Deze grafiek deelt daarom in op het gestandaardiseerd besteedbaar inkomen zonder de box 3-belasting (`belastingPerDeciel`). Dan betaalt groep 1 € 0,4 mld en groep 10 € 3,8 mld. Box 1 verandert weinig (groep 10 € 59,3 → € 60,1 mld).
- **Kleuren:** `--box1` (inktblauw) en `--box3` (oker), per modus gecontroleerd met de dataviz-validator (licht #3d5a99 / #b8741a, donker #6f8fd6 / #b47a22): binnen de helderheidsband, ook bij kleurenblindheid te onderscheiden, contrast ≥ 3:1. Rood en groen blijven voor winst en verlies.

Uitkomst 2026: de hoogste 10% betaalt 40% van alle belasting in box 1 en box 3, de laagste helft 15%; de hoogste groep betaalt 40% van de box 3-belasting.

## Fase 29: verschil met nu

### D-081 Verschil in belasting per inkomensgroep

Wens van de eigenaar (4 november 2026): in de grafiek van D-080 is het verschil met nu niet goed te zien. Een knop maakt de huidige situatie nul, zodat de staven het verschil laten zien. Eerst als voorbeeld voorgelegd (vlaktaks 35%) en goedgekeurd.

- Vinkje "Verschil met nu" in de legenda, alleen in een scenario. De staven zijn dan het verschil in belasting per huishouden per jaar (box 1 en box 3, met dezelfde vinkjes), omhoog meer en omlaag minder; per box gestapeld vanaf de nullijn. De eenheid is euro per huishouden per jaar, omdat dat het makkelijkst te begrijpen is; het bedrag voor de hele groep (€ mld) staat bij aanwijzen en in de tabel.
- Eén getal bij de staaf met het grootste verschil. Verandert er niets in de gekozen boxen, dan staat dat er in een zin onder.
- Onder de grafiek: "Alleen belasting. Wat er met toeslagen gebeurt, zie je bij 'Wie gaat erop vooruit of achteruit?'". Bij een vlaktaks betaalt elke groep minder belasting (samen € 28,7 mld), omdat de toeslagen verdwijnen; zonder die zin lijkt het of iedereen erop vooruitgaat.
- Kleuren blijven box 1 en box 3; rood en groen zijn voor wat huishoudens netto overhouden, en dit is alleen de belasting.

## Fase 30: uitkeringen en toeslagen in het verschil

### D-082 Uitkeringen en toeslagen als derde laag

Wens van de eigenaar (4 november 2026): bij voorstellen als "toeslagen afschaffen" en "zonder huurtoeslag" stond het verschil met nu (D-081) overal op 0, omdat de grafiek alleen belasting telde. De eigenaar wil één term voor alles wat huishoudens van de overheid ontvangen; gekozen is "Uitkeringen en toeslagen".

- Derde vinkje "Uitkeringen en toeslagen", alleen bij "Verschil met nu" en standaard aan. Minder ontvangen telt omhoog, net als meer belasting: voor de portemonnee is dat hetzelfde. Titel dan "Hoeveel meer betaalt of minder krijgt elke inkomensgroep?". Zonder verschil blijft de grafiek het aandeel in de belasting; uitkeringen passen niet in "welk deel van de belasting".
- Wat erin zit: AOW (alleen het AOW-deel, niet het aanvullend pensioen), bijstand, WW en WIA, de vier toeslagen, kinderbijslag en basisinkomen. Uitkeringen tellen bruto, want de belasting erover staat al bij box 1; zo telt niets dubbel. Bij een netto gekoppelde uitkering vallen het bruto verschil en het verschil in belasting tegen elkaar weg.
- De engine geeft per huishouden een nieuw veld `uitkering` (bruto uitkeringen na netto-koppeling en na wat het basisinkomen vervangt; zit al in `bruto`). `belastingPerDeciel` telt per groep `ontvangen` op. Geen andere rekenregels, dus geen nieuwe modelversie; de golden tests blijven gelijk.
- Het totaal per groep komt dicht bij "Wie gaat erop vooruit of achteruit?", maar niet precies, omdat de groepen daar zijn ingedeeld met de box 3-belasting erin (zie de open vraag bij fase 27). (Gecorrigeerd in fase 31: hier stond dat ook de Zvw-bijdrage en het gedragseffect meetellen. Het gedragseffect staat standaard uit, dus het verschil komt alleen door de indeling.)
- Kleur: paars (`--ontvangen`, licht #9c6bc9, donker #9a52b8), naast box 1 en box 3 gecontroleerd op alle paren (kleurenblindheid, normaal zicht, contrast) in licht en donker.

## Fase 31: Belastingplan 2027 aangenomen in de Tweede Kamer

### D-083 Basispad 2027 is het aangenomen plan, zonder routes

De Tweede Kamer nam het Belastingplan 2027 op 12 november 2026 aan met 76 tegen 74 stemmen (Handelingen II 2026/27, nr. 24). Vraag van de eigenaar (13 november): 2027 bijwerken met het akkoord. Besluit van de eigenaar: de pagina "Belastingplan 2027" toont het aangenomen plan, zonder de drie routes (D-063, D-070). Die routes waren wijzigingen op het oude voorstel en zouden op het aangenomen plan dubbel tellen. Ze staan in de git-geschiedenis.

Wat er in de wet zit, naast het wetsvoorstel met de tweede nota van wijziging:

- **Derde nota van wijziging** (37 022, nr. 29, 4 november): de inflatiecorrectie voor 2027 wordt voor 59,8% toegepast in plaats van 48%, dus × 1,015548 in plaats van × 1,01248 (de € 347 miljoen uit de Kamerbrief van 3 november), en × 1,011661 voor de eerste schijfgrens. Ook de aftrek specifieke zorgkosten (per 2028) en de btw op sierteelt; die zitten niet in het model.
- **Vierde nota van wijziging** (37 022, nr. 51, 10 november): de schijfgrenzen met die indexatie: € 39.337 en € 80.819.
- **Amendement Grinwis c.s.** (nr. 42): eerste en tweede schijf −0,14 procentpunt, de verlaging van de ouderenkorting met € 100 vervalt, en de drie bedragen van de arbeidskorting stijgen € 17 in plaats van € 133.
- **Amendement Klaver en Dassen** (nr. 80, PRO en Volt): eerste schijf nog eens −0,25 procentpunt. Het lagere box 3-tarief (35,5%) en het toptarief van 38,5% gelden pas vanaf 2029; de bevroren schijfgrens in box 2 en de erf- en schenkbelasting zitten niet in het model.
- Niet voor 2027: amendement 78 (eerste schijf −0,03 procentpunt vanaf 2028), 73 (geen beperkte indexatie in 2028), en de amendementen over auto's, vliegbelasting en de WBSO.

Gevolg in `data/parameters/2027.yaml`:

- Tarieven 35,84% (8,19% belasting plus 27,65% premies volksverzekeringen) tot € 39.337, 38,02% tot € 80.819, daarboven 49,50%. Voor AOW'ers in de eerste schijf 17,94%. Officieel: vierde nota van wijziging plus de amendementen.
- Maximaal aftrektarief eigen woning 38,02%: dat beweegt mee met de tweede schijf. In D-070 bleef het bij de route nog 38,16%; dat was te voorzichtig.
- Heffingskortingen en het heffingsvrij vermogen in box 3: de bedragen van 2026 × 1,015548, naar boven afgerond op hele euro's. Zo komen ook de bedragen in tabel 1 en 2 van de memorie van toelichting uit (bijvoorbeeld € 3.115 × 1,01248 = € 3.153,87 → € 3.154). Dit blijft een raming tot de officiële bedragen in december: algemene heffingskorting € 3.164 (AOW'ers € 1.584, het deel zonder AOW-premie), arbeidskorting € 1.029 / € 5.400 / € 5.791 met knikken op € 12.151 en € 26.247, ouderenkorting € 2.100 tot € 46.718, alleenstaande ouderenkorting € 549, combinatiekorting maximaal € 2.927 vanaf € 6.336, heffingsvrij vermogen € 60.280. Afbouwpunten die aan het minimumloon hangen (€ 30.910 en € 47.834) blijven gelijk; de afbouw van de algemene heffingskorting is weer zo dat die nul is bij het toptarief (6,34% en 3,174%).

Effect ten opzichte van het oude basispad: het model geeft de overheid € 1,37 mld minder aan box 1 (de stukken: € 0,88 mld voor amendement 80 en € 0,35 mld voor de derde nota; amendement 42 is budgetneutraal). Wie werkt en € 46.000 verdient, houdt € 6 per maand meer over, bij € 120.000 € 12; AOW'ers € 16 tot € 23 (ouderenkorting); bij € 20.000 is het € 3 minder, omdat de arbeidskorting minder stijgt. De bijstand verandert niet (netto-koppeling).

De site: `aangenomen: true` in `verkiezing.yaml` (nieuw veld in het schema). De pagina, de home, "Volgende stap" op Jouw situatie en het deelplaatje spreken dan van het aangenomen plan in plaats van het plan van het kabinet en de routes; er is geen stap 2 meer. Geen andere rekenregels, dus geen nieuwe modelversie; de golden tests (2026) blijven gelijk.

Bijwerken: na de stemming in de Eerste Kamer (december) en als de officiële bedragen van de heffingskortingen er zijn.

## Fase 32: noot over box 3

### D-084 Box 3 in 2027 in één noot

Vraag van de eigenaar (13 november 2026): op sociale media ging rond dat iedereen met wat vermogen in box 3 veel meer gaat betalen. In twee zinnen op de pagina Belastingplan 2027 zetten wat er echt verandert.

- Nieuw, optioneel veld `noot` (titel en tekst) in `verkiezing.yaml`, getoond als opvallende kaart onder de uitleg.
- Inhoud: in 2027 blijft het forfaitaire stelsel met 36% en de tegenbewijsregeling; het heffingsvrij vermogen gaat naar ongeveer € 60.000 (€ 60.280, raming, D-083). Het tarief van 38,5% boven € 60.000 rendement per jaar (amendement 80) gaat met de rest van het nieuwe stelsel in op 1 januari 2029 (Belastingplan 2027, artikel III); volgens de toelichting van het amendement raakt het vrijwel alleen mensen met meer dan een miljoen euro vermogen.
- De zin over box 3 aan het eind van de uitleg is weg, zodat het niet dubbel staat.
- Aangepast op verzoek van de eigenaar (13 november 2026): de bijzin dat het hogere tarief "vrijwel alleen mensen met meer dan een miljoen euro vermogen" raakt, is weg uit de noot en de changelog; te politiek. De noot zegt alleen dat het tarief van 38,5% pas in 2029 komt.

## Fase 33: box 3 in 2029

### D-085 Rekenvoorbeeld box 3 op basis van werkelijk rendement

Wens van de eigenaar (13 november 2026): naast "Wat doet het plan met jou?" een blok voor 2029, met een invulveld voor je rendement, dat laat zien hoeveel belasting je dan betaalt. Geen volledige kolom 2029: de meeste bedragen voor 2029 zijn onbekend, en box 3 hangt dan af van je echte rendement, dat het model niet kent.

**Regels** (`data/vooruitblik/box3-2029.yaml`, schema en rekenregel in `regels/box3werkelijk.ts`):

- Wet werkelijk rendement box 3 (36 748, nr. 2; aangenomen door de Tweede Kamer op 12 februari 2026): het inkomen is het resultaat min € 1.800 heffingsvrij resultaat per persoon (artikel 5.2 en 5.40); rente en dividend zijn reguliere voordelen (artikel 5.7); een negatief resultaat telt als verlies voor zover het hoger is dan € 500 en wordt verrekend met latere jaren (artikel 5.65 en 5.67).
- Novelle uitbreiding vermogenswinstbelasting box 3 (37 053, aangenomen op 12 november 2026): alle financiële instrumenten vallen onder de vermogenswinstbelasting, dus koerswinst telt pas bij verkoop; de verkrijgingsprijs is de waarde op 1 januari 2029, dus winst van daarvoor blijft onbelast; bij banktegoeden is het rendement de rente. Ingang 1 januari 2029.
- Tarief 35,5%, boven € 60.000 per persoon 38,5% (Belastingplan 2027, artikel III, amendement 80). Partners verdelen in het voorbeeld gelijk; bij oplopende tarieven is dat het voordeligst.
- De Eerste Kamer moet over alle drie nog stemmen. Bedragen zonder inflatiecorrectie.

**Vergelijking met 2027:** het forfaitaire stelsel (`box3`), maar nooit meer dan 36% over het echte rendement, zonder heffingsvrij vermogen en met de koersstijging, ook als je niet verkoopt (tegenbewijsregeling; Belastingdienst, "Wat is mijn werkelijk rendement?").

**Invoer:** spaargeld en "beleggingen en tweede woning" uit de situatie; de bezoeker kiest rente op spaargeld, dividend en rente op beleggingen, koersstijging, en of hij de beleggingen in 2029 verkoopt. Startwaarden 1,5%, 2% en 5%: voorbeeldwaarden van Box1lab, geen voorspelling (in het databestand, met die toelichting). Schulden en de andere regels voor een tweede woning (vermogenswinst bij verkoop, huur) zitten niet in het voorbeeld; dat staat erbij. Zonder spaargeld en beleggingen staat er alleen een korte uitleg en de uitnodiging ze in te vullen.

**Opmaak:** naast stap 1 als er ruimte is (twee kolommen vanaf ongeveer 816 px voor de inhoud), anders eronder. Nieuw veld `box3Vooruitblik` (jaar) in `verkiezing.yaml`.

Voorbeeld (alleenstaand, € 40.000 spaargeld en € 150.000 beleggingen, 1,5% / 2% / 5%): 2027 € 2.474, 2029 € 639 zonder verkoop en € 3.302 als je verkoopt. De rekenregels van het model voor 2026 en 2027 veranderen niet: geen nieuwe modelversie, golden tests gelijk.

## Fase 34: verkoopbedrag

### D-086 Hoeveel je verkoopt in plaats van alles of niets

Wens van de eigenaar (13 november 2026): in het rekenvoorbeeld van D-085 een veld voor het bedrag dat je verkoopt, omdat bijvoorbeeld € 10.000 verkopen iets anders oplevert dan alles verkopen.

- Het vinkje "Ik verkoop mijn beleggingen" is vervangen door "Bedrag dat je in 2029 verkoopt (€)", standaard 0.
- Belast is alleen de winst op dat deel: de verkoopprijs min de verkrijgingsprijs. Voor wat je op 1 januari 2029 al had, is de verkrijgingsprijs de waarde op die dag (novelle 37 053, memorie van toelichting, paragraaf 2.2). Het voorbeeld verkoopt aan het eind van het jaar, dus het verkochte deel was op 1 januari verkocht / (1 + koersstijging) waard; winst = verkocht × koersstijging / (1 + koersstijging). Bij een koersdaling is het verlies.
- Meer verkopen dan de beleggingen aan het eind van het jaar waard zijn, kan niet; het voorbeeld rekent dan met die waarde en zegt dat erbij.
- In de uitleg staat nu ook: "verkoopprijs min de waarde op 1 januari 2029 (of je aankoopprijs als je later koopt)".
- Niet in het voorbeeld: verkopen na meer jaren groei, bijkopen tegen een andere prijs (gemiddelde verkrijgingsprijs) en kosten. Het blok blijft één jaar.

Voorbeeld: € 200.000 beleggingen, 2% dividend, 5% koersstijging, € 10.000 verkocht: € 476 winst, belasting 2029 € 950 (zonder verkoop € 781).

## Fase 36: later verkopen is later betalen

### D-087 Uitleg onder de uitkomst van box 3 in 2029

Wens van de eigenaar (13 november 2026): duidelijk maken dat je in jaren zonder verkoop alleen over rente en dividend betaalt, en in het jaar van verkoop over de opgebouwde winst. Niet in het blauwe vlak (dat gaat over 2027 en blijft kort), maar direct onder de uitkomst van het rekenvoorbeeld (D-085).

- Met een verkoop en koerswinst: "Hierin zit € … koerswinst, omdat je in 2029 verkoopt. In jaren dat je niets verkoopt, betaal je alleen over rente en dividend. Koerswinst wordt belast in het jaar dat je verkoopt, en dan over alle winst sinds 1 januari 2029, of sinds je de beleggingen kocht als dat later was. Wachten met verkopen betekent dus later betalen, niet minder."
- Zonder verkoop: "Je verkoopt niets, dus je betaalt alleen over rente en dividend. Verkoop je later, dan betaal je in dat jaar over alle winst sinds 1 januari 2029: wachten met verkopen betekent later betalen, niet minder."
- Bewust geen "dus heb je voordeel": of je over meerdere jaren samen meer of minder betaalt dan in het oude stelsel, hangt af van je rendement. Een berekening over meerdere jaren is voorgesteld maar nog niet gebouwd.

## Fase 37: rekenregels na de expertreview

### D-088 Fouten uit de review van model 0.5.0

Op 10 november 2026 heeft een expert (Fable 5.2, op verzoek van de eigenaar) de calculator gecontroleerd op commit 96176d4. De bedragen van 2026 klopten, op het AOW-vakantiegeld na; de fouten zaten in hoe regels samenwerken. De eigenaar vroeg de nodige wijzigingen door te voeren. Elke fout heeft een test in `packages/engine/test/review.test.ts`, met de huishoudens uit de review. Modelversie 0.6.0.

- **E1 Vakantiegeld op pensioen.** `jaarbedrag` deed bij elk maandbedrag behalve zzp 8% erbij, ook bij een pensioen; het vinkje stond daar niet. Nu alleen bij loon en bij WW of WIA. Een pensioen vul je in zoals het op je rekening komt. (Sommige fondsen betalen in mei apart vakantiegeld; de meeste niet. Wie dat heeft, kan het jaarbedrag invullen.)
- **E2 Afbouw over het verzamelinkomen.** De algemene heffingskorting bouwt sinds 2025 af over het verzamelinkomen, box 1 + 2 + 3 (Rijksoverheid, "Wat is een heffingskorting"); de ouderenkorting deed dat al (D-073 noemde het als gat). `box1Uitkomst` krijgt het box 3-inkomen mee voor de kortingen. Voorbeeld uit de review (€ 50.000 loon, € 100.000 spaargeld, € 150.000 beleggingen): € 502 meer belasting.
- **E3 Onbenutte kortingen tegen box 3.** Een heffingskorting is een belastingdeel en premiedelen, in de verhouding van het tarief in de eerste schijf: 8,10 / 35,75 belasting (Belastingdienst, Fiscale Informatie 2026, Heffingskortingen); voor AOW'ers 8,10 / 17,85. Alleen het belastingdeel kan van de belasting in box 3 af; het premiedeel alleen van de premies. Nieuwe parameter `box1.premieVolksverzekeringen` (27,65 in 2026 en 2027). De review noemde "tot € 3.115 per persoon"; dat is te veel, het is hoogstens het belastingdeel (€ 706). Geen inkomen en € 200.000 spaargeld: box 3 € 648 → € 0.
- **Partners.** Partners mogen het box 3-inkomen vrij verdelen (art. 2.17). Omdat de verdeling nu uitmaakt voor de kortingen, kiest het model de goedkoopste verdeling (`verdeelBox3`). De belasting is stuksgewijs lineair in de verdeling, dus die ligt op een uiteinde of een knik: waar iemands verzamelinkomen een knik van de afbouw van de algemene heffingskorting of ouderenkorting bereikt, of waar iemand met de onbenutte korting precies zijn deel belastingvrij maakt. Eerst probeerde het model stappen van 5%; dat maakte de doorrekening van de bevolking op CI te traag (59 ms, eis onder 50 ms) en vond soms een iets duurdere verdeling. Met de knikken en een opgeslagen schijventabel per parameterset kost het weinig extra.
- **Hoe het in het resultaat staat.** `belasting` is de box 1-belasting zonder het effect van vermogen; `box3` is alles wat het vermogen kost: box 3-belasting na de onbenutte kortingen, plus de lagere kortingen door het box 3-inkomen. Zo blijft het bedrag bovenaan los van het vermogen (D-076). In het overheidssaldo staat de lagere korting daardoor bij "Box 3".
- **E4 Tariefsaanpassing** (Wet IB 2001, art. 2.10 lid 2 en 3): 11,94% over het laagste van de posten en het deel van belastbaar inkomen plus posten boven € 78.426. Posten: ondernemersaftrek, mkb-winstvrijstelling en de aftrekbare kosten van de eigen woning (art. 3.120), dus de rente. (a) Voor ondernemers ontbrak hij: zzp € 150.000 winst € 2.400 meer belasting. Nieuwe parameter `ondernemers.aftrekMaxTarief` (37,56; 2027 38,02), los van `eigenWoning.aftrekMaxTarief`, omdat voorstellen dat laatste op 0 zetten om de hypotheekrenteaftrek af te schaffen. (b) Bij de eigen woning ging hij over het saldo (rente − forfait − Hillen); nu over de rente. Het forfait wordt gewoon tegen het toptarief belast. Review-voorbeeld (€ 250.000, WOZ € 1,5 mln, € 30.000 rente): € 985 meer belasting. Nieuwe functie `tariefsaanpassing`; `aftrekbeperking` rekent nu met belastbaar inkomen en rente.
- **E5 Kinderopvangtoeslag** alleen als alle ouders soort "werk" hebben. Studie, trajecten en een zieke partner tellen in het echt ook; dat staat op de site. `Resultaat.beperkingen` zegt waarom, voor de uitleg op Jouw situatie.
- **E6 Huurtoeslag.** Alleen voor een zelfstandige woning (Wet op de huurtoeslag, art. 11 lid 1): nieuwe vraag "Ik huur een hele woning, met een eigen voordeur, keuken en toilet (geen kamer)", standaard aan (`zelfstandigeWoning`; bewaarde situaties krijgen die standaard). Is iedereen jonger dan 21 en zijn er geen kinderen, dan telt de huur tot € 498,20 (art. 13 lid 1 onder b; parameter `toeslagen.huurtoeslag.jongeren`; 2027 geraamd × 1,026). Niet: de uitzondering voor een handicap en aangewezen onzelfstandige woonvormen.
- **E7 AOW-leeftijd.** Vanaf de AOW-leeftijd krijgt iedereen AOW (volledige opbouw). Bij loondienst of zzp komt het loon of de winst erbij (`Lid.aowLeeftijd`): tarieven en kortingen voor AOW'ers, arbeidskorting over het loon, bijdrage Zvw alleen over de AOW (loondienst) of over alles (zzp), netto-koppeling en basisinkomen over het AOW-deel. Bijstand, WW en WIA stoppen bij de AOW-leeftijd: dan alleen AOW. De site noemt dat bij het veld.
- **E8 Vermogensgrens bijstand**: € 8.000 alleen, € 16.000 voor een paar of een alleenstaande ouder (Participatiewet art. 34; bedragen van gemeente Den Haag en Noardeast-Fryslân; Rijksoverheid had geen pagina met de bedragen). Spaargeld plus beleggingen min schulden; de eigen woning niet. Daarboven geen bijstand en een uitleg bij de uitkomst. 2027: raming gelijk aan 2026.
- **E9 AOW-vakantiegeld** per halfjaar: € 106,55 / € 76,10 tot juli (MAX Vandaag), € 104,78 / € 74,85 daarna (Knab). svb.nl was niet bereikbaar; nakijken staat in PROGRESS.
- **Meegevonden.** Het voordeel van de eigen woning (`eigenWoning`) telde de belasting van meerderjarige kinderen ten onrechte mee. In het saldo maakte dat niets uit, maar de verdeling tussen de posten "Box 1" en "Eigen woning" klopte niet: voorstellen die de hypotheekrenteaftrek afschaffen, kregen elk een ander bedrag bij "Eigen woning" (€ 4,65 / € 6,99 / € 6,47 mld). Nu is dat bij alle drie € 6,05 mld: wat de aftrek nu kost.

Niet gedaan uit de review: E10 en de punten voor de site staan in fase 38. De standaard "Onthoud op dit apparaat" blijft aan (D-077, besluit van de eigenaar).

**Gevolg voor de bevolking** (opnieuw herwogen; de doelen kloppen weer): box 1 € 149,5 → € 150,6 mld, waarvan € 0,25 mld de tariefsaanpassing voor ondernemers en ongeveer € 0,8 mld die voor de eigen woning (met een klein effect van het herwegen). Box 3 € 9,5 → € 9,9 mld: + € 0,46 mld lagere kortingen, − € 0,04 mld onbenutte kortingen. Kinderopvangtoeslag vóór herweging € 8,15 → € 8,14 mld: in de bevolking hebben bijna alleen werkende ouders opvang. Armoede 10,29% → 10,42%, kinderen 10,06% → 10,49%, Gini 0,2321 → 0,2317.

**Golden-verschillen** (saldo per jaar): vlaktaks 35% −€ 2,50 → −€ 3,69 mld (het huidige stelsel brengt € 1,0 mld meer op via de tariefsaanpassing en € 0,4 mld via box 3; de vlaktaks schaft beide af); 35/40/45% € 29,84 → € 28,84 mld (zelfde reden); zonder hypotheekrenteaftrek € 7,99 → € 7,56 mld en zonder aftrek en forfait € 6,90 → € 6,47 mld (de aftrek kost nu minder, door de tariefsaanpassing over de rente); hypotheekrenteaftrek 30% € 1,19 → € 1,67 mld (de tariefsaanpassing gaat nu over de hele rente, in alle schijven boven 30%); algemene heffingskorting + € 500 −€ 4,57 → −€ 4,53 mld; zonder huurtoeslag en toeslagen afschaffen gelijk. Oplosser vlaktaks: vrijstelling € 23.342 → € 23.035. Voorbeeldhuishoudens: P20 (AOW) door het vakantiegeld per halfjaar; P90 en P99 (eigen woning, toptarief) € 272 en € 501 meer belasting.

## Fase 38: Jouw situatie na de expertreview

### D-089 Duidelijker, toegankelijker en neutraler

De punten uit dezelfde review (D-088) over de site. Bouwt voort op fase 37.

- **E10 Twee keer "Te besteden".** Bovenaan staat wat je overhoudt zonder zorgpremie en box 3 (D-076, D-079); de curve liet het besteedbaar inkomen zien (€ 36.268 tegen € 38.152 in het voorbeeld). De curve laat nu hetzelfde bedrag zien ("Wat je overhoudt", `Curve.over`). Op de pagina van het Belastingplan staat een regel "Premie zorgverzekering", heet het totaal "Te besteden na zorgpremie" en zegt de toelichting waarom het lager is dan bovenaan. Daar blijft het besteedbaar inkomen staan, omdat het verschil tussen de jaren ook box 3 en de premie moet meetellen.
- **Het antwoord vooraan.** Het bedrag per maand is het grootste getal (44px), met "Je houdt per maand over om van te leven" erboven en het jaarbedrag eronder; de kerngetallen zijn kleiner (26px). Alleen deze regel heeft `aria-live`, niet de hele uitkomst.
- **Fouten in de invoer.** De melding zegt welk veld niet klopt (bijvoorbeeld "Vul de leeftijd in, tussen 15 en 110 jaar."), en de uitkomst van de laatste goede invoer blijft staan.
- **Voorstellen.** Naast elk voorstel staat wat het de overheid per jaar kost of oplevert (uit dezelfde doorrekening als de voorstellenpagina), ook op een telefoon (op een eigen regel). De staven hebben één kleur; plus en min staan bij het getal. Zo zie je wat je zelf wint of verliest niet los van de rekening.
- **Grafieken.** Een stippellijn bij 50% marginale druk, met het gebied erboven licht gekleurd; de uitleg zegt nu dat "armoedeval" voor lage inkomens geldt. Beide lijngrafieken hebben een tabel (elf punten) en een beschrijving met jouw getal.
- **Teksten.** "€ 100 bruto per maand erbij (plus vakantiegeld)" als er vakantiegeld bovenop komt; "Een dag per week minder werken"; "Een baby erbij, zonder kinderopvang", niet bij de AOW-leeftijd. Bij 2027: "Bij hetzelfde bruto inkomen; prijzen stijgen ook, dus dit is geen koopkrachtcijfer." Bij alleen bijstand: wat je netto krijgt, niet bruto en belasting. "Je plek in Nederland (schatting)", "ongeveer …%". Onderaan een lijst wat er niet in zit, afhankelijk van de invoer, met de regels en de modelversie. In het formulier: "Vakantiegeld komt er nog bij (8%)", "Huur per maand, zonder servicekosten", een hint naar bijstand bij geen inkomen, "Klopt dit?" boven € 50.000 per maand, kortere privacytekst en de bijstandsuitleg in korte zinnen.
- **Toegankelijkheid.** Randen van invoervelden `--rand-invoer` (3,7:1 licht, 3,6:1 donker; was 1,35:1). De knoppen Alleen/Met partner en Huur/Koop zijn een groep met `aria-pressed` (geen radiogroep meer). Kleine tekst in het formulier 14px.
- **Privacy en techniek.** Een Content-Security-Policy `connect-src 'self'`, en `npm run schermafdrukken` faalt als een pagina iets bij een andere site ophaalt. De deploy draait nu dezelfde controles als CI vóór de build. De kop van `2026.yaml` zei dat alles tegen officiële bronnen was gecontroleerd; nu staat er dat sommige bedragen uit de pers komen.

**Niet gedaan, voor de eigenaar** (in PROGRESS): standaard niet onthouden (D-077 is een besluit van de eigenaar); meer voorbeelden van de andere kant bij de voorstellen, of de keuze uitleggen (politieke keuze); fouten melden zonder GitHub (e-mail of formulier is een externe dienst); "weet ik niet" bij de pensioenpremie. Ook niet: een andere schaal voor "Je plek in Nederland" (V1; de CBS-factoren zijn niet gecontroleerd), een rand om het scrollende formulier, een andere kleur voor belasting in de waterval en vertraagd rekenen; die zijn klein of niet gemeten.

## Fase 39: formulier in een smalle kolom

### D-090 De vraag boven het veld, zonder uitlegregels

Op Jouw situatie staat het formulier in een kolom van hoogstens 380px. Of de vraag naast of boven het veld stond, hing af van de breedte van het scherm (480px). Op een computer stonden ze dus naast elkaar, met ongeveer 100px voor de vraag: lange woorden als "pensioenpremie" liepen over het veld heen, en de uitlegregels besloegen vier of vijf regels.

- **Indeling.** Het formulier is een container (`container: invoer / inline-size`); onder 460px eigen breedte staat de vraag boven het veld. Zo is het in de kolom naast de uitkomst, in het paneel op de andere tabbladen en op een telefoon; alleen waar het formulier breed is (een tablet zonder tweede kolom) staan ze nog naast elkaar.
- **Uitlegregels weg** (wens van de eigenaar). "Staat op je loonstrook" bij de pensioenpremie is weg. Bij de hypotheekrente is "alleen de rente; weet je die niet, klik op de rekenmachine" weg; "zonder aflossing" staat nu in de vraag zelf ("Hypotheekrente per maand, zonder aflossing"), omdat het hele maandbedrag invullen een grote fout geeft. Dat de rekenknop opvalt, rekent nu op het icoon en de tooltip "Rente uitrekenen" (wijkt af van D-075).
- **Kortere vraag:** "Beleggingen en 2e woning" (ook in de uitleg bij Box 3 in 2029).

Geen andere rekenregels; de golden tests blijven gelijk.

## Fase 40: licht of donker

### D-091 Een knop voor licht of donker

Wens van de eigenaar. De kleuren kenden al `data-theme` op `<html>` (fase 14); er was alleen geen knop.

- **Knop.** Rechtsboven in de kop, naast het menu, op elke pagina. Een maan in licht, een zon in donker; voor een schermlezer een schakelaar "Donkere weergave" met `aria-pressed`.
- **Standaard het apparaat.** Zolang je niets kiest, volgt de site `prefers-color-scheme`, zoals eerst, en wisselt mee als je apparaat wisselt. Klik je, dan geldt je keuze.
- **Onthouden.** De keuze staat in `localStorage` (`box1lab-thema`), los van je situatie: het is geen gegeven over jou, dus "Onthoud" en "Wis mijn gegevens" gaan er niet over. De pagina Over zegt dat we die keuze onthouden. Een klein script in `<head>` zet de keuze vóór het tekenen, zodat de pagina niet eerst in de andere kleur verschijnt; het zet ook de kleur van de adresbalk (`theme-color`).
- **Grafieken** gebruiken alleen de kleurvariabelen, dus ze wisselen mee zonder eigen code.
- `npm run schermafdrukken` controleert dat de knop wisselt en dat de keuze na herladen blijft.

Geen andere rekenregels.

## Fix: zorgpremie en scenariolab (model 0.7.0)

### D-093 Zorgpremie nergens van het besteedbaar inkomen

Drie meldingen van de eigenaar (17 november 2026), nagerekend met de engine. (In het plan heette dit besluit D-092; dat nummer is al in gebruik in de open PR van fase 41.)

- **Besluit van de eigenaar.** De nominale premie van de zorgverzekering is geen belasting, maar een verplichte aankoop bij een derde partij, net als de huur. Dat gold al voor het bedrag bovenaan Jouw situatie (D-079); nu overal.
- **Engine.** `besteedbaar` is bruto min pensioenpremie, belasting (box 1 en box 3) en Zvw-bijdrage, plus toeslagen, kinderbijslag en basisinkomen; de premie gaat er niet meer af. `overVanInkomen` is `besteedbaar + box3`. `Resultaat.zorgpremie` blijft, alleen ter informatie. "Wat als" (`watals.ts`) telt de premie niet meer bij de belasting. Dit raakt het lab, de voorstellen, de jaarvergelijking en de bevolkingscijfers (inkomensgroepen, armoede, Gini, je plek in Nederland).
- **Kalibratie.** Het CBS trekt de premie voor de basisverzekering wél af. `scripts/kalibreer.ts` vergelijkt de decielgrenzen daarom met `besteedbaarCbs` (model min zorgpremie min hypotheekrente plus huurwaarde). De nagebootste bevolking is gelijk gebleven: in `data/populatie/2026.json` veranderde alleen het versielabel. Het rapport zegt bij de uitkomsten dat die het modelbegrip gebruiken.
- **Nieuwe cijfers 2026 (golden).** Armoedegrens € 22.330 → € 23.725. Armoede personen 10,42% → 9,38%, kinderen 10,49% → 9,59%. Gini 0,2317 → 0,2217. Vlaktaks 35%: armoede 16,04% → 14,73%. Toeslagen afschaffen: 16,45% → 15,18%. Het saldo van elk voorstel en de oplosser blijven gelijk. Het besteedbaar inkomen van elk voorbeeldhuishouden stijgt met precies € 1.884 per volwassene, in elk scenario; belasting en toeslagen blijven gelijk. De effecten per inkomensgroep (in procenten) en de aandelen winnaars en verliezers verschuiven, omdat de noemer groter is en de rangorde iets anders. Ons armoedecijfer is daardoor ongeveer 1 procentpunt lager dan met het CBS-begrip en niet één op één te vergelijken met CBS of SCP; dat staat op de methodiekpagina.
- **Jaarvergelijking.** Een hogere premie in 2027 telt niet meer mee in het verschil, een hogere zorgtoeslag wel. Het onderdeel heet "Zvw-bijdrage" (na de premie blijft van sectie `zorg` alleen die over). De rij "Premie zorgverzekering" is weg en het totaal heet "Te besteden"; de toelichting zegt waarom de premie er niet in zit (wijzigt E10 in D-089).
- **Lab: gedragseffect niet voor één huishouden.** "Wat betekent dit voor jou?" en de voorbeeldhuishoudens rekenden met het gedragseffect, zodat je eigen bruto inkomen veranderde (€ 36.000 met ETI 0,25 werd € 35.389). Nieuw: `statisch(p)` zet `gedrag.eti` op 0; de inkomenscurves gebruikten dat al. Eén huishouden rekent statisch, het gedragseffect hoort bij de bevolkingscijfers.
- **Lab: het overzicht telt op.** "Wat betekent dit voor jou?" toont bruto inkomen, pensioenpremie, belasting en premies (inclusief Zvw-bijdrage), belasting box 3, toeslagen, kinderbijslag en basisinkomen, tot "Te besteden". Een regel die nu en hiermee 0 is, valt weg, behalve bruto, belasting en toeslagen. Voorbeeld van de melding: vlaktaks 40% zonder vrijstelling en kortingen, basisinkomen € 1.000 per maand, € 36.000 bruto: 36.000 − 14.400 + 12.000 = 33.600 (test in `basisinkomen.test.ts`).
- **Niet veranderd.** Huurtoeslag bij een huur boven € 932,93 is geen fout: sinds 2026 is er geen harde huurgrens meer, alleen een maximum huur waarover je toeslag krijgt.

## Lab: brede groepen en voorbeeldhuishoudens

### D-094 Effect per brede groep; voorbeeldhuishoudens zonder percentiel

Wens van de eigenaar (17 november 2026). Het lab laat zien wat een scenario doet voor werkenden, AOW'ers, mensen in de bijstand enzovoort. De P10–P99-indeling van de voorbeeldhuishoudens mag weg, want juist de soorten huishoudens zijn interessant. "Vergelijk met een voorstel" mag weg.

- **Indelingen (`metrics/groepen.ts`).** Naast de tien inkomensgroepen zijn er zes indelingen:
  - inkomensbron: werknemers, zelfstandigen, AOW'ers, bijstand, WW en arbeidsongeschiktheid, zonder eigen inkomen
  - huishouden: alleenstaanden, paren zonder kinderen, paren met kinderen (allebei werkend of niet), eenoudergezinnen
  - leeftijd van de hoofdbewoner
  - wonen: corporatie, andere huur, koop
  - toeslagen: krijgt nu wel of geen toeslagen
  - vermogen: betaalt nu wel of geen box 3-belasting

  Elk huishouden valt in precies één groep per indeling, zodat de groepen samen de hele bevolking zijn. Voor de inkomensbron telt de grootste bron in het huishouden. Een paar met één AOW'er en één werkende valt dus in de groep van de grootste bron. Net als de decielen volgt de indeling het huidige beleid (`Basis.groepen`), zodat je in elk scenario dezelfde mensen vergelijkt.

- **Leeftijdsgrenzen in de parameters.** `methodiek.leeftijdsgroepen: [30, 50]`, plus `uitkeringen.aowLeeftijd`. Er staan geen grenzen in de code.
- **Uitkomst.** `simuleer` geeft per indeling per groep hetzelfde als per deciel: het gemiddelde, het relatieve effect en de aandelen winnaars en verliezers. Daarbij komt `omvang`: het aandeel van alle personen in die groep. Een lege groep krijgt nullen en het lab verbergt hem; "zonder eigen inkomen" is in 2026 leeg. De test controleert dat de groepen per indeling optellen tot 100% en tot het landelijke effect.
- **Waar in het lab.** In de bestaande blokken "Wie gaat erop vooruit of achteruit?" en "Hoeveel mensen winnen en verliezen?". Daarboven staan knoppen "Bekijk per": Inkomen, Inkomensbron, Huishouden, Leeftijd, Wonen, Toeslagen, Vermogen. Een apart blok zou dezelfde twee grafieken herhalen; zo blijft er één plek die laat zien wie het merkt. Bij elke groep staat welk deel van de mensen erin valt. Kleine groepen zijn minder precies; de bijstand telt 114 modelhuishoudens, samen 2% van de mensen. Dat staat op de methodiekpagina.
- **Voorbeeldhuishoudens.** Het zijn er vijftien in plaats van acht, en elk heet naar wie het is:
  - bijstand: alleenstaand, eenoudergezin, paar met kinderen
  - WW
  - AOW'er alleenstaand, en een AOW-paar met spaargeld
  - laag loon, en een eenoudergezin dat werkt
  - alleenstaand modaal (`loon.modaal`, CPB)
  - alleenverdiener, en tweeverdieners met kinderopvang
  - anderhalfverdieners, tweeverdieners met kinderen, tweeverdieners zonder kinderen
  - topinkomen

  Het voorbeeld "Jij" is weg: jouw situatie staat er alleen bij als je die hebt ingevuld. Er is geen zzp'er bij, omdat de eenvoudige invoer geen ondernemers kent.

- **Golden.** Alleen het blok `voorbeelden` verandert, omdat de id's nieuw zijn. Alle landelijke cijfers en scenario's blijven gelijk. De vijf overgenomen huishoudens (oud P10, P20, P50, P75 en P90) geven precies dezelfde uitkomsten. P99 heet nu "Topinkomen" en heeft € 500.000 vermogen, zodat box 3 meetelt.
- **Weg: "Vergelijk met een voorstel".** Daarmee verdwijnt ook `simuleerVergelijking` uit `site/src/lib/rekenen.ts`.

### D-095 Staafgrafieken: waarden in een kolom, figuren op gelijke hoogte

Melding van de eigenaar (17 november 2026): in het lab lopen dingen door elkaar; de voorbeeldhuishoudens moeten op volgorde van het effect; twee figuren naast elkaar moeten op dezelfde hoogte beginnen.

- **Waarden in een kolom (`StavenDivergent`).** De waarde stond naast de staaf, en sprong naar de andere kant van de nullijn als er geen ruimte was. Daardoor stonden de waarden afwisselend links en rechts, soms over de nullijn heen. Nu staan alle waarden rechts in een eigen kolom, rechts uitgelijnd en in de tekstkleur van vooruit of achteruit (neutraal bij `neutraal` en bij bijna nul). Geprobeerd en afgewezen: ruimte reserveren naast de langste staaf. Met labels naast de staven en lange waarden ("−13,5% · −€ 3.283") werden de staven te klein en sprongen de waarden toch.
- **Tekst boven lijnen.** Labels, toelichtingen en waarden krijgen een rand in de kaartkleur (`paint-order: stroke`), zodat raster- en nullijn er niet doorheen lopen.
- **Labels boven de staven.** Er is meer ruimte boven een label dan tussen label en staaf (rij 54 in plaats van 50 px, staaf 18 px), zodat duidelijk is welk label bij welke staaf hoort.
- **Figuren naast elkaar.** `Figuur` heeft altijd drie delen (kop, legenda, inhoud). De nieuwe klasse `.figuren-naast` (global.css) zet ze in een subgrid, zodat kop, legenda en grafiek links en rechts op dezelfde hoogte beginnen. Onder elkaar (container smaller dan 620 px) komt er ruimte tussen. Gebruikt in het lab bij de groepen en bij netto inkomen en marginale druk.
- **Voorbeeldhuishoudens op volgorde.** Van meeste achteruit naar meeste vooruit; zonder scenario in de volgorde van het bestand. "Jij" staat daartussen, in de accentkleur (`nadruk`).
- Dit raakt ook de staafgrafieken op Jouw situatie (wat doen de voorstellen met jou) en bij de verkiezingen.

### D-096 Tooltips en hover in de grafieken

Melding van de eigenaar (18 november 2026): de grafieken en de tooltips op de live site zijn nog niet goed. Bekeken in Chrome, op 1300 en 390 px breed, met muis en met tikken.

Wat er mis was:

- **De tooltip viel buiten de grafiek.** Hij klapte naar links zodra de aanwijzer binnen 200 px van de rechterrand kwam. Op een telefoon is dat bijna overal, en daar viel hij links buiten beeld.
- **Lange regels liepen buiten het kader** (`white-space: nowrap` met `max-width`).
- **De tooltip lag over de rij waar je naar keek** en over de bedragen eronder. Hij herhaalde vooral wat er al stond.
- **Op een telefoon verdween hij meteen.** Na een tik volgt `pointerleave`.
- **De bedragen staan in een kolom rechts (D-095),** zodat het oog van staaf naar bedrag een lange weg heeft.
- **Rijen met € 0 waren leeg.**
- **Op een telefoon waren de staven bij de inkomensgroepen een paar pixels breed,** en de aslabels liepen in elkaar.
- **Bij de lijnen ontbraken punten op de lijnen en het verschil.**

Wat er nu is:

- **`Tooltip`**
  - meet zijn eigen maat en blijft binnen de container
  - staat boven de rij; past dat niet, dan onder de rij (`onder`), nooit eroverheen
  - breekt lange regels af
  - kan een kleurstaaltje per regel tonen (`TipRegel`, blok of lijn)
  - met `onsluit` sluit een tik buiten de grafiek hem
- **In alle grafieken** blijft de tooltip op een aanraakscherm staan na een tik (`pointerdown`; `pointerleave` alleen bij muis).
- **`StavenDivergent`**
  - om en om een lichte band per rij, en de rij onder de aanwijzer sterker; zo lees je van label naar bedrag
  - staan de labels boven de staven, dan lopen raster- en nullijn alleen langs de staaf, niet door de tekst; de rand om de tekst uit D-095 is weg
  - de labels gaan ook boven de staven als er naast label en bedrag minder dan 140 px voor de staven overblijft
  - altijd minstens één streepje op de as aan elke kant van de nul
  - geen zichtbaar verschil: een punt op de nullijn
- **`Gestapeld`**
  - percentages in de vlakken die breed genoeg zijn, in een tekstkleur die past bij licht of sterk vlak (`--op-sterk`)
  - de rij licht op
  - staaltjes in de tooltip
- **`Lijnen`**
  - punten op elke lijn bij het inkomen waar je wijst
  - staaltjes (gestippeld of doorgetrokken) in de tooltip
  - het verschil tussen scenario en nu, in euro of procentpunt
  - in het lab heet de reeks "Huidig 2026", net als in de legenda
- **Lab**
  - de tooltip bij de groepen zegt ook het bedrag per maand en hoeveel van de groep erop achteruit en vooruit gaat
  - kortere omschrijvingen van de voorbeeldhuishoudens, die nu ook op een telefoon blijven staan
- **Browsertest:** de tooltip blijft binnen de grafiek en ligt niet over de eigen rij.

Niet gedaan, mogelijk later:

- de twee lijngrafieken tegelijk laten meebewegen
- de rijen met het toetsenbord bereikbaar maken
- de staafgrafiek in HTML in plaats van SVG, zodat de browser de tekst meet in plaats van een schatting per teken

### D-097 "% in armoede" en de Gini op een wereldranglijst

Op verzoek van de eigenaar heet "Armoederisico" in de site nu "% in armoede" (lab, voorstellen, verkiezingen, methodiek); de berekening is niet veranderd. Bij de Gini staat de plek van Nederland in de wereld.

- **Bron.** Gini-index van de Wereldbank (World Development Indicators, `SI.POV.GINI`), per land het nieuwste cijfer vanaf 2014, alleen landen (geen regio's). Opgehaald op 18 november 2026: 155 landen, Nederland 25,7 (2021), plek 7. `npm run gini:landen` schrijft `data/vergelijking/gini-landen.yaml` opnieuw; het schema controleert dat Nederland apart staat, dat geen land dubbel staat en dat elk cijfer van na `vanafJaar` is.
- **Verankerd aan de Wereldbank.** Onze Gini (0,222) is lager dan die van de Wereldbank, omdat we een ander inkomen meten (gestandaardiseerd besteedbaar inkomen uit de nagebootste bevolking; inkomen uit vermogen zit er maar deels in). Zouden we die direct op de lijst zetten, dan stond Nederland op plek 1, terwijl dat volgens de Wereldbank plek 7 is. Daarom: index = Wereldbank-cijfer voor Nederland + 100 × (Gini scenario − Gini huidig), afgerond op één decimaal zoals de Wereldbank publiceert. Plek = 1 + het aantal landen met een lagere index; een gelijke index deelt de plek.
- **Beperking, op de methodiekpagina.** Landen meten met inkomen of met consumptie, en niet in hetzelfde jaar; de plek is een ruwe indicatie.
- `giniWereldPlek` staat in de engine (`metrics/wereldrang.ts`), zodat de UI zelf niet rekent. Het lab rekent in de browser, verkiezingen en Belastingplan tijdens de build.

Golden: geen verschil. De berekening van armoede en Gini blijft gelijk, en de wereldplek staat niet in het golden-bestand. `MODEL_VERSIE` blijft daarom ook gelijk.

### D-098 Onder de armoedegrens (CBS, Nibud en SCP) in plaats van het armoederisico

De eigenaar wil het aantal mensen onder de armoedegrens tonen, niet het armoederisico, en daarbij de definitie van het CBS aanhouden. Het armoederisico (60% van het mediane gestandaardiseerde inkomen, `methodiek.armoedegrens`) is weg; `MODEL_VERSIE` 0.7.0 → 0.8.0.

**Definitie** (CBS, Nibud en SCP, _De nieuwe methode om armoede in Nederland te meten_, 2024, paragraaf 2 en 3.2; CBS, _Leven in armoede 2025_, bijlage A). Een huishouden is arm als

- het inkomen lager is dan zijn eigen armoedegrens, én
- het vrij opneembaar vermogen niet groter is dan die grens over een jaar.

**Hoe het model rekent** (`metrics/armoede.ts`):

- **Grens per maand** = normbedrag van het huishoudtype zonder de normhuur (tabel A1 min A2; energie blijft het normbedrag), plus de werkelijke huur. Huishoudtype: volwassenen (ook kinderen van 18 of ouder), tieners van 13 tot 18 en kinderen tot 13; 35 typen tot vijf personen. Daarbuiten geeft de engine een fout; de bevolking heeft geen grotere huishoudens.
- **Indexatie**: bedragen 2024, verhoogd met de alternatieve cpi voor koopkracht- en armoedecijfers van het CPB (MEV 2027: 3,3% in 2025 en 3,3% in 2026). Het CBS gebruikt elk jaar de nieuwe minimumvoorbeeldbegroting van het Nibud; die tabel is er voor 2025 en 2026 nog niet. Daarom staat er "Raming:" in de bron.
- **Inkomen** = besteedbaar − kinderopvangtoeslag − nominale premie − gemiddeld eigen risico per volwassene. Het CBS telt de kinderopvangtoeslag niet mee, en de opvangkosten zitten ook niet in ons `besteedbaar`. Het eigen risico is de opbrengst uit de VWS-begroting (€ 3,44 mld in 2026) gedeeld door de volwassenen in de bevolking: € 233 per jaar. Het CBS maakt dat bedrag nog per leeftijd verschillend.
- **Vermogen** = banktegoeden + overige bezittingen in box 3, zonder schulden en zonder de eigen woning. Ondernemingsvermogen en aanmerkelijk belang zitten niet in het model.
- **Scenario's**: de grens blijft die van het huidige beleid (`basis.params`); inkomen, premie en toeslagen veranderen wel.

**Afwijkingen van het CBS**

1. **Woonlasten van eigenaren.** Het CBS telt hypotheekrente plus exploitatielasten (groot onderhoud, erfpacht, opstalverzekering, OZB). Het model kent alleen de hypotheekrente. Daarom krijgen eigenaren de normhuur, zoals het CBS doet als de woonlasten onbekend zijn. Een gemiddelde van de exploitatielasten met bron is niet gevonden: CBS 85949NED geeft alleen netto woonlasten in totaal. Dit is de grootste onzekerheid: met alleen de hypotheekrente als woonlast zou armoede 2,4% zijn; met de normhuur is het 4,1%.
2. **Energie** is altijd het normbedrag: het verbruik zit niet in het model. Het CBS doet dit ook, maar alleen als het verbruik onbekend is.
3. Geen studentenhuishoudens en geen niet-gebruik van toeslagen.

**Uitkomst 2026:** 4,15% personen en 2,97% kinderen. Ter vergelijking (`data/kalibratie/2026.yaml`): de CPB-raming voor 2026 is 2,6% en 2,4% (MEV 2027), de CBS-realisatie 2024 3,1% en 2,8%.

Golden: alleen de armoedecijfers veranderen. `kalibratie.armoedegrens` (€ 23.725) maakt plaats voor `eigenRisico` (232,78) en `armoedeKinderen`.

| Scenario                        | Armoede oud | Armoede nieuw | Kinderen oud | Kinderen nieuw |
| ------------------------------- | ----------- | ------------- | ------------ | -------------- |
| huidig                          | 9,38%       | 4,15%         | 9,59%        | 2,97%          |
| vlaktaks 35%                    | 14,73%      | 8,15%         | 16,54%       | 11,75%         |
| drie schijven                   | 17,81%      | 9,61%         | 19,26%       | 13,59%         |
| zonder huurtoeslag              | 11,26%      | 6,14%         | 10,57%       | 5,56%          |
| zonder HRA                      | 9,77%       | 4,27%         | 10,16%       | 3,04%          |
| HRA 30%                         | 9,50%       | 4,15%         | 9,84%        | 2,97%          |
| zonder HRA en forfait           | 9,77%       | 4,24%         | 10,16%       | 3,04%          |
| toeslagen afschaffen            | 15,18%      | 8,85%         | 16,40%       | 12,13%         |
| hogere algemene heffingskorting | 9,10%       | 3,98%         | 9,17%        | 2,75%          |

Saldi, Gini en de effecten per groep zijn ongewijzigd. Het kalibratierapport is opnieuw gemaakt; de bevolking zelf niet, alleen de modelversie in de toelichting.

## Inleggen voor je pensioen (model 0.9.0)

### D-099 Wat je terugkrijgt als je inlegt op een pensioenrekening

Op verzoek van de eigenaar staat op Jouw situatie een kopje "Inleggen voor je pensioen": als je € X inlegt op een pensioenrekening of lijfrenteverzekering, hoeveel krijg je dan terug van de Belastingdienst? De bezoeker kiest het bedrag (standaard € 5.000), en bij twee werkenden wie inlegt.

- **Rekenregel** (`regels/lijfrente.ts`, `pensioenrekening.ts`). Een nieuw veld `Lid.lijfrentepremie` gaat af van het belastbaar inkomen en dus van het toetsingsinkomen, maar niet van het arbeidsinkomen (de arbeidskorting blijft gelijk) en niet van het bijdrage-inkomen Zvw; zo heeft de rechter het uitgelegd. De lijfrenteaftrek valt niet onder de tariefsaanpassing: boven de laatste schijfgrens krijg je het toptarief terug. De aftrek gaat niet verder dan inkomen nul.
- **Uitkomst.** Teruggave = minder belasting in box 1 en box 3. De extra toeslagen staan apart, omdat ze niet als teruggave van de Belastingdienst komen. Netto kosten = inleg − teruggave − extra toeslagen.
- **Jaarruimte.** Wie geen pensioen opbouwt via het werk: 30% van (arbeidsinkomen tot € 137.800 − € 19.172), artikel 3.127. Bij een werknemer het loon na de eigen pensioenpremie, bij een zzp'er de winst vóór ondernemersaftrek. De wet neemt het inkomen van vorig jaar; wij nemen dit jaar. Wie wel pensioen opbouwt via het werk, heeft minder ruimte (factor A of de pensioenpremie); dat staat niet in de invoer. Dan rekenen we met de hele inleg en verwijzen we naar het hulpmiddel van de Belastingdienst. Standaard: werknemers bouwen pensioen op via het werk, zzp'ers niet; de bezoeker kan dat aanzetten of uitzetten. De reserveringsruimte (niet gebruikte ruimte van eerdere jaren) zit er niet in.
- **Niet voor** bijstand, uitkeringen en wie de AOW-leeftijd heeft.
- **Neutraliteit.** De tekst noemt ook de keerzijde: het geld komt pas vrij bij je pensioen, en dan betaal je er belasting over. Geen aanbieders, geen links naar aanbieders. Advertenties naast dit kopje zijn een aparte beslissing van de eigenaar (D-049).

Voorbeelden 2026, alleenstaande, € 5.000 inleg, geen pensioen via het werk: € 48.000 loon → € 2.198 terug (44%: 37,56% plus de afbouw van de algemene heffingskorting); € 150.000 → € 2.475 (49,5%); € 30.000 loon en € 900 huur → jaarruimte € 3.248, € 1.178 terug en € 913 meer toeslag.

Golden: geen verschil. In de nagebootste bevolking legt niemand in (`lijfrentepremie` ontbreekt), en de lijfrentepremieaftrek in de begroting blijft een vaste post bij de overige aftrekposten. `MODEL_VERSIE` 0.8.0 → 0.9.0, omdat er een rekenregel bij komt.

## Lab: basisinkomen en netto-koppeling uitgelegd (model 0.10.0)

### D-100 Geen negatieve belasting meer, en een controle van de kosten van het basisinkomen

Op verzoek van de eigenaar (23 november 2026).

- **Negatieve belasting eruit.** De knop "Negatieve belasting (Friedman)" en de parameter `box1.negatieveBelasting` zijn weg, met de rekenregel in `box1.ts` en `brutoVoorNetto` (D-071 vervalt op dit punt). Een gedeelde link met die instelling opent zonder: `decodeerScenario` laat vervallen parameters weg (`VERVALLEN` in `scenario/code.ts`) in plaats van de hele link te weigeren. De groep in het lab heet nu "Basisinkomen".
- **(i) bij de knoppen.** Een knop kan een `info` hebben (tekst of lijst alinea's) achter een (i) (`Info.svelte`: bij aanwijzen, focus of een tik). De knoppen "AOW houdt het netto bedrag" en "Bijstand houdt het netto bedrag" leggen uit wat aan en uit doet, en dat een basisinkomen altijd van de AOW en de bijstand afgaat, ook als de knop uit staat. Ook het basisinkomen zelf heeft een (i) met de uitgangspunten.
- **(i) bij de posten.** In "Wat betekent het voor de overheid?" heeft "Basisinkomen" een (i) met het aantal volwassenen, het bedrag en het totaal (uit `Basis.volwassenen` en de post zelf; de site rekent niets), en waar de besparing staat. "Uitkeringen en AOW" legt uit wat in die post zit.

**Controle van de kosten.** Gerekend op de nagebootste bevolking van 2026, alleen het basisinkomen, verder niets veranderd:

| Per volwassene per maand | Basisinkomen | Uitkeringen en AOW | Box 1       | Zvw        | Box 3      | Saldo        |
| ------------------------ | ------------ | ------------------ | ----------- | ---------- | ---------- | ------------ |
| € 500                    | −€ 88,7 mld  | +€ 31,4 mld        | −€ 8,0 mld  | −€ 1,3 mld | −€ 0,1 mld | −€ 66,9 mld  |
| € 1.000                  | −€ 177,5 mld | +€ 53,6 mld        | −€ 10,6 mld | −€ 2,3 mld | −€ 0,3 mld | −€ 137,0 mld |
| € 1.400                  | −€ 248,5 mld | +€ 60,2 mld        | −€ 10,6 mld | −€ 2,6 mld | −€ 0,3 mld | −€ 201,8 mld |

- De bruto kosten zijn precies het aantal volwassenen (14,79 miljoen: 12,81 miljoen hoofdbewoners en partners plus 1,99 miljoen meerderjarige kinderen) × het bedrag × 12; een test controleert dat.
- De besparing loopt op tot bijna alle bruto AOW (€ 57,0 mld, 3,43 miljoen AOW'ers) en bijstand (€ 4,7 mld, 0,24 miljoen personen) in het model. Door de lagere uitkeringen komt er minder belasting en Zvw-bijdrage binnen; tussen € 1.000 en € 1.400 nauwelijks meer, omdat het laatste stuk van de AOW door de heffingskortingen al onbelast is. Box 3: wie minder inkomen heeft, houdt meer heffingskorting over voor box 3 (D-088).
- Toeslagen veranderen niet: het basisinkomen telt niet mee in het toetsingsinkomen, en wie een deel van de uitkering kwijtraakt, houdt het oude toetsingsinkomen (D-071).
- De bevolking bestaat uit particuliere huishoudens (de inkomensstatistiek van het CBS). Bewoners van instellingen, zoals verpleeghuizen, ontbreken: aan de kostenkant (hun basisinkomen) en aan de besparingskant (hun AOW). Ook het aantal AOW'ers ligt daardoor lager dan in de begroting.
- Statisch: het basisinkomen verandert niet hoeveel mensen werken. Het gedragseffect gaat alleen over de tarieven.

**Correctie bij de bijstand.** De bijstand vult het inkomen van het hele gezin aan tot de norm. Had maar één van twee partners bijstand (de ander werkt, of heeft WW of geen inkomen), dan ging alleen het eigen basisinkomen van de bijstand af, en kreeg het gezin het basisinkomen van de partner erbij. Nu gaat ook het basisinkomen van de partner van de bijstand af, voor zover het niet al een eigen AOW van die partner vervangt (`berekenHuishouden`, stap 1: eerst de anderen, dan wie bijstand heeft). In de nagebootste bevolking hebben alleen alleenstaanden en paren waarvan beide partners bijstand hebben bijstand, dus de cijfers hierboven veranderen niet. Wel bij jouw eigen situatie in het lab.

Golden: geen verschil (het huidige beleid heeft geen basisinkomen en geen negatieve belasting). `MODEL_VERSIE` 0.9.0 → 0.10.0, omdat een rekenregel vervalt en er een verandert.

## Jouw situatie: aansluiting op het bedrag bovenaan

### D-101 Vakjes "terug van de Belastingdienst" en "toeslagen", en een vinkje voor de hypotheekrenteaftrek

Op verzoek van de eigenaar (8 december 2026): het vakje "loon per maand" sloot niet aan op het bedrag bovenaan, en wie een koophuis invulde, kreeg altijd hypotheekrenteaftrek.

- **Vinkje "Ik trek de hypotheekrente af van de belasting"** (standaard aan, veld `hypotheekrenteAftrekbaar` in de invoer; ontbreekt = aan, zodat bewaarde situaties en gedeelde invoer blijven werken). Uit: `huishoudenUitInvoer` geeft rente 0 door, de WOZ-waarde blijft. Dat rekent precies als de wet: het eigenwoningforfait telt, de rente niet, en de Wet Hillen-aftrek over het forfait geldt (artikel 3.123a Wet IB 2001). De ingevulde rente blijft staan. De uitleg noemt de twee gewone gevallen (langer dan 30 jaar, of na 2012 afgesloten zonder af te lossen) en dat die schuld in box 3 hoort; dat vult de bezoeker zelf in bij Schulden. Strikt genomen was het vinkje niet nodig (rente 0 rekent hetzelfde), maar zo ziet de bezoeker dat er een keuze is en hoeft het bedrag niet weg.
- **Aansluiting** (`aansluiting` in `loonstrook.ts`): staat al het inkomen op een loonstrook (loon of WW/WIA per maand, onder de AOW-leeftijd, geen bijstand, geen meerderjarig kind met inkomen), dan is `viaAangifte` = netto volgens het model (bruto − pensioenpremie − box 1-belasting − Zvw) min de netto loonstroken met hun extra's. Dat is de eigen woning (`Resultaat.eigenWoning`) plus kortingen die de loonheffing niet geeft, zoals de inkomensafhankelijke combinatiekorting. Loonstroken + via de aangifte + toeslagen en kinderbijslag = `overVanInkomen` (zonder box 3, D-076). Kan het niet sluitend (zzp, AOW, een jaarbedrag), dan toont het vakje alleen het effect van de eigen woning en staat er geen zin dat het optelt.
- Het vakje heet "Terug van de Belastingdienst" of "Bijbetalen aan de Belastingdienst" (alleen het forfait, of de Hillen-aftrek die afloopt), per maand; in werkelijkheid via de aangifte of maandelijks via een voorlopige aanslag. Onder de vakjes: "Samen is dit het bedrag hierboven", met de extra's over twaalf maanden verdeeld.

Geen rekenregel veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-102 Rekenhulp voor de eigen pensioenpremie

Op verzoek van de eigenaar (8 december 2026), net als de rekenhulp voor de hypotheekrente (D-075). Raakt ook de open vraag "weet ik niet" bij de pensioenpremie.

- **Rekenregel:** werknemersdeel × (pensioengevend loon tot de aftoppingsgrens − franchise), `pensioenpremieUitRegeling` in `regels/pensioen.ts`; `standaardPensioenpremie` gebruikt hem nu ook, met de regeling uit de parameters. Geen nieuwe getallen in code of parameters.
- **Vooraf ingevuld:** het loon met `pensioengevendLoon` (bruto jaarloon met vakantiegeld en 13e maand, zonder bonus), de franchise en het werknemersdeel uit `pensioenpremie` in de parameters (ABP, OP/NP, met bron). Alles is aan te passen; de aftoppingsgrens niet.
- **Geen lijst met fondsen.** Gezocht naar PFZW, PMT, PME en bpfBOUW (2026). Het werknemersdeel verschilt per cao of werkgever: PMT noemt alleen een maximaal werknemersaandeel, bpfBOUW heeft per cao een ander percentage, en bij PFZW staat het deel van de werknemer in de cao, niet bij het fonds. Een fonds noemen met een bedrag dat voor veel deelnemers niet klopt, is erger dan geen fonds noemen. De uitleg verwijst naar de site van het fonds of het pensioenreglement.
- **Deeltijd** zit er niet in: veel fondsen passen de franchise aan, maar niet allemaal op dezelfde manier. De uitleg zegt dat je dan moet kijken of je franchise lager is.
- Het venster werkt als dat van de rente: één venster tegelijk open, Escape of buiten klikken sluit, de focus gaat terug naar de knop, en wat je in het venster invult, bewaren we niet. De code voor beide vensters is nu gedeeld (`hulp`, `wisselHulp`, het icoon als snippet).

Geen rekenregel veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

## Belastingplan 2027: officiële bedragen van december

### D-103 Ramingen 2027 vervangen door de officiële bedragen die er nu zijn

Op verzoek van de eigenaar (8 december 2026): 2027 bijwerken met wat er inmiddels bekend is. De Eerste Kamer besprak het Belastingplan op 7 en 8 december en stemt op 15 december (eerstekamer.nl, dossier 37 022). De Belastingdienst heeft de Fiscale informatie 2027 al online; die bedragen gaan uit van het plan zoals de Tweede Kamer het aannam.

Vervangen (alles in `data/parameters/2027.yaml`, met bron):

- **Heffingskortingen** (Fiscale informatie 2027, hoofdstuk 21). De ramingen klopten voor de algemene heffingskorting (€ 3.164, 6,340%), de ouderenkorting en de alleenstaande ouderenkorting. Anders dan geraamd: AOW'ers € 1.585 (was € 1.584); de knikken van de arbeidskorting liggen op € 12.438 en € 26.865 (waren € 12.151 en € 26.247), het afbouwpunt op € 47.784 (was € 47.834), met 8,273%, 30,297% en 1,869%; de arbeidskorting voor AOW'ers volgens de eigen tabel (was die van 2026); de combinatiekorting voor AOW'ers 5,73% vanaf € 6.336, maximaal € 1.466 (was € 1.514).
- **Typefout op belastingdienst.nl:** het derde stuk van de arbeidskorting begint volgens de pagina bij "€ 5.500". Dat sluit niet aan: € 1.029 + 30,297% × (€ 26.865 − € 12.438) = € 5.400, en € 5.400 + 1,869% × (€ 47.784 − € 26.865) = € 5.791, het bedrag waarmee het vierde stuk begint. Wij nemen € 5.400; de test "de knikken sluiten op elkaar aan" bewaakt dat.
- **Eigen woning** (hoofdstuk 10): villagrens € 1.370.000 (€ 1.350.000 × 1,015548, de hogere correctie; Rendement noemde in september nog € 1.360.000 uit de sleuteltabel bij het wetsvoorstel). Wet Hillen 67,067% (was 71,867%). Volgens onze lezing noemt de pagina als forfait op de grens € 4.950; 0,35% × € 1.370.000 = € 4.795, en zo rekent het model (`eigenwoningforfait`).
- **Box 3** (hoofdstuk 13): heffingsvrij vermogen € 60.098 en schuldendrempel € 3.900. Dat is € 59.357 × 1,01248: de hogere inflatiecorrectie uit de derde nota van wijziging (1,015548) geldt niet voor het heffingsvrij vermogen. In D-083 rekenden we die wel toe (€ 60.280). De rendementen op banktegoeden en schulden blijven een raming tot begin 2028.
- **Zorgtoeslag:** standaardpremie € 2.286 (Staatscourant 2026, 41699; was € 2.277 uit de begroting). Het maximale toetsingsinkomen volgt daaruit (€ 43.013 en € 54.287), en de maximale zorgtoeslag (€ 140 en € 270 per maand) is precies de tabel van de Belastingdienst. De vermogensgrens blijft een raming.
- **Zorg:** gemiddelde nominale premie € 2.038, de NZa-berekening uit de echte premies 2027 in dezelfde regeling (was € 2.029, de raming uit de begroting); bijdrage Zvw 5,02% tot € 82.543 (Staatscourant 2026, 39593; was € 82.547 van het CPB).
- **Huurtoeslag** (Volkshuisvesting Nederland, parameters 2027; Regeling huurtoeslaggrenzen 2027): huurgrens € 959,71, kwaliteitskortingsgrens en huurgrens jongeren € 517,14, aftoppingsgrenzen € 740,12 en € 793,18, minimum basishuur € 212,70 en € 210,89, inkomensijkpunt € 24.150 en € 32.475. De huurgrens steeg met de inflatie (1,0287), de andere grenzen met de huurontwikkeling (1,038), niet met de tabelcorrectiefactor die we gebruikten. Nog geraamd: inkomensvrijstelling kinderen en vermogensgrens.
- **Kinderopvangtoeslag:** maximum uurprijzen € 11,60, € 10,31 en € 8,77, de voorlopige cijfers van het kabinet (+3,32%). Nog een raming; de tabel met inkomens blijft die van 2026 (TODO).

Nog niet bekend, blijft geraamd: AOW, bijstand en de vermogensgrens van de bijstand, kinderbijslag, kindgebonden budget (het wetsvoorstel 36 923 met de hogere kinderbijslag en de snellere afbouw is aangehouden en zit er niet in), de tabel van de kinderopvangtoeslag, de ABP-premie en de AOW-franchise voor de jaarruimte.

Effect ten opzichte van de raming van 13 november, bij hetzelfde bruto inkomen (2027-regels):

| Huishouden                                    | Per maand |
| --------------------------------------------- | --------- |
| Alleen, € 20.000, huur € 750                  | −€ 11,83  |
| Alleen, € 30.000, huur € 850                  | +€ 1,55   |
| Alleen, € 50.000 tot € 120.000 (ook met koop) | −€ 0,27   |
| AOW alleen, huur € 700                        | −€ 2,06   |
| AOW met € 25.000 pensioen, koop zonder schuld | −€ 2,67   |

Het grootste verschil, bij lage inkomens, komt van de arbeidskorting: de eerste knik ligt hoger dan geraamd, dus de korting groeit later. Voor heel Nederland (nagebootste bevolking 2026 met de regels van 2027): saldo voor de overheid −€ 2,50 mld ten opzichte van 2026 in plaats van −€ 2,59 mld. Box 1 kost € 0,24 mld minder (arbeidskorting), de zorgtoeslag € 0,05 mld en de kinderopvangtoeslag € 0,12 mld meer.

Geen rekenregel veranderd: golden (2026) gelijk, geen nieuwe `MODEL_VERSIE`. Tests met 2027-bedragen bijgewerkt (box 3 in 2029 naast 2027, zorgtoeslag), en een nieuwe test met de officiële bedragen.

## Pensioenpremie opzoeken

### D-104 Regelingen opzoeken in plaats van zelf rekenen, en een gemiddelde voor wie het niet weet

Op verzoek van de eigenaar (8 december 2026). De rekenhulp uit D-102 (loon, franchise en percentage zelf invullen) was te lastig. Besluit van de eigenaar: een lijst met een stuk of tien regelingen om op te zoeken, later uit te breiden; een "weet ik niet"-optie; en geen velden meer voor franchise en percentage.

**Opzoeken.** `data/pensioenregelingen/<jaar>.yaml` (schema in `packages/engine/src/pensioenregelingen.ts`, gecontroleerd door `npm run valideer`). Per regeling: naam zoals een bezoeker het zou zeggen, fonds, zoekwoorden, en één of meer premiedelen (werknemersdeel, franchise en maximum bij voltijd), met bron. Regel: alleen regelingen waarvan het werknemersdeel als één getal is gepubliceerd. PMT, PME en Detailhandel noemen alleen een maximum en staan er dus niet in; bij PFZW verschilt de verdeling per cao, dus staat alleen de cao VVT (50%, ActiZ) en de cao Kinderopvang (12,9%, OAK) erin.

**Deeltijd.** De fondsen rekenen met (voltijdloon − franchise) × deeltijdfactor (ABP-voorbeeld, PFZW-toelichting, Pensioenfonds Vervoer, BPL; bij bpfBOUW franchise en maximum naar rato van de premie-uren). `premieVolgensRegeling` doet dat met het echte loon: franchise en maximum naar rato. De bezoeker vult alleen in hoeveel procent van een volle werkweek hij werkt (standaard 100). Bij hetzelfde loon geeft deeltijd dus een hogere premie: het voltijdloon is hoger.

**Premiedelen.** Een aparte premie die ook ten laste van de werknemer komt, telt mee: WIA-excedent bij PFZW VVT (1,70% boven € 79.409, zonder maximum), de WIA-premie bij Vervoer (0,90%), arbeidsongeschiktheidspensioen en risicoproduct bij bpfBOUW. Premies voor opleidings- en sociale fondsen niet. De kleine ABP-premie voor arbeidsongeschiktheidspensioen (per sector, boven € 29.700) zit er niet in.

**Weet ik niet.** `pensioenSchatting` deelt de werknemers met premie in de nagebootste bevolking in twintig even grote loonklassen en neemt per klasse premie ÷ loon (2026: 5,0% tot 5,6%). Zo sluit de schatting aan op de bevolking, die per 10%-groep op CBS is afgestemd (D-062). Het is een gemiddelde: bij lage lonen kan de echte premie lager zijn door de franchise; dat zegt de tekst ("je echte premie kan anders zijn").

**Loon.** Zoals in D-102: het bruto jaarloon met vakantiegeld en 13e maand, zonder bonus (`pensioengevendLoon`); de bezoeker ziet het bedrag, maar past het niet aan.

**Site.** De gegevens worden tijdens de build gemaakt (`site/src/lib/basis.ts`, `pensioenHulp`) en gaan als prop naar het formulier op Jouw situatie, in het lab en bij de voorstellen en verkiezingen. Zonder gegevens is er geen rekenknop. Is er voor een jaar geen bestand, dan alleen het gemiddelde. Niet bewaard: wat je in het venster kiest; alleen het bedrag dat je overneemt (afgerond op hele euro's).

Bronnen per regeling staan in het databestand. Geen rekenregel van het model veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-105 Meer pensioenregelingen: maximum werknemersdeel, franchise per uur, en "je werkgever bepaalt"

Op verzoek van de eigenaar (9 december 2026): meer regelingen, ook commerciële zoals Doenpensioen. Erbij: PMT, Pensioenfonds Detailhandel, StiPP, BPF Schilders en het Pensioenfonds voor de Architectenbureaus (bronnen in het databestand). Daarvoor drie uitbreidingen van het schema:

- **`werknemerMaximaal`.** PMT en Detailhandel publiceren het werknemersdeel als het meeste dat de werkgever mag inhouden (PMT: 36,74% van 27,98%; Detailhandel: 6,075%). Dat is in de praktijk vaak wat werknemers betalen, en zonder deze fondsen mist een groot deel van de werknemers. Daarom wijken we af van de regel in D-104 ("alleen één gepubliceerd getal"): de regeling staat erin met het maximum, en de site zegt erbij dat je minder kunt betalen als je werkgever meer meebetaalt.
- **`perUur`.** StiPP rekent met een uurfranchise (€ 9,24) en een maximum uurloon (€ 42,42) maal de pensioengevende uren. In plaats van een volle werkweek te verzinnen, vraagt de site dan hoeveel uur je per week werkt; uren per jaar = uren per week × 52.
- **`werkgeverBepaalt`.** Bij een verzekeraar of algemeen pensioenfonds (Doenpensioen, a.s.r./Aegon, BeFrank, Brand New Day, Centraal Beheer, De Nationale APF, Nationale-Nederlanden, Zwitserleven) spreekt elke werkgever zelf de premie en de verdeling af (KVK). Eén regel in de lijst vangt die zoekwoorden op; kies je die, dan legt de site uit dat het per bedrijf verschilt en wijst naar de loonstrook en het gemiddelde. Geen bedrag.

Verder `urenPerWeek` (alleen uitleg: architecten rekenen met 40 uur als voltijd) en een risicodeel zonder franchise (BPF Schilders: 0,615% over het hele pensioenloon tot het maximum).

Nog niet: Horeca & Catering (franchise 2026 niet gevonden), Pensioen Schoonmaak (documenten 2026 niet bereikbaar), PME (verdeling niet gevonden), PFZW-cao's buiten VVT en Kinderopvang, Koopvaardij (alleen de totale premie). `premieVolgensRegeling` krijgt nu `{ deeltijd }` of `{ urenPerWeek }`. Geen rekenregel van het model veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-106 De pensioenpremie rekent mee als het loon verandert

Op verzoek van de eigenaar (18 december 2026): wie in de rekenhulp een regeling kiest (bijvoorbeeld ABP) en daarna het bruto loon verandert, moet een premie zien die meebeweegt, met franchise en maximum.

**Koppeling in de invoer.** Neem je in de rekenhulp een bedrag over, dan bewaart het formulier ook waar het vandaan komt: `pensioenregeling: { id, deeltijd?, urenPerWeek? }` bij de persoon (`persoonInvoerSchema`), met `id` een regeling uit `data/pensioenregelingen/<jaar>.yaml` of `"gemiddeld"` (`GEMIDDELD`, daarom geen id van een regeling meer). Optioneel, dus oude bewaarde situaties blijven geldig. Het model rekent er niet mee: alleen met `pensioenpremiePerMaand`.

**Meerekenen.** `premieVolgensKoppeling` (engine) rekent de premie per jaar uit met `premieVolgensRegeling` (zelfde deeltijd of uren, franchise en maximum naar rato) of `geschattePensioenpremie` bij het nieuwe loon. Het formulier doet dat bij elke wijziging en zet het afgeronde maandbedrag in het veld. Een verandering van het loon lezen we als een ander uurloon, niet als meer of minder uren: wie meer uren gaat werken, past de deeltijd aan in de rekenhulp (die opent met de eerdere keuze).

**Wanneer niet.** Typ je zelf een bedrag in het vak, dan vervalt de koppeling en blijft je bedrag staan. Staat de regeling er niet (meer) in, of bepaalt de werkgever de premie, dan blijft het laatste bedrag staan. Onder het vak staat met welke regeling we rekenen.

Geen rekenregel van het model veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-107 Belastingplan 2027 aangenomen door de Eerste Kamer; meer officiële bedragen 2027

Op verzoek van de eigenaar (18 december 2026): nagaan of 2027 nog klopt.

**Stemming.** De Eerste Kamer nam het Belastingplan 2027 op 15 december 2026 ongewijzigd aan (https://www.eerstekamer.nl/wetsvoorstel/37022_belastingplan_2027), en dezelfde dag de Wet werkelijk rendement box 3 en de novelle. De aangenomen motie over de personeelskorting verandert de wet niet. Daarom: "onder voorbehoud van de stemming" weg uit de bronnen; de pagina Belastingplan 2027 zegt nu "aangenomen door de Tweede Kamer en op 15 december 2026 door de Eerste Kamer" (`datum` is de laatste stemming); het deelplaatje zegt "Aangenomen".

**Nu officieel** (bronnen in `data/parameters/2027.yaml`):

- AOW per 1 januari 2027 (SVB): € 1.697,79 en € 111,81 vakantiegeld per maand alleenstaand, € 1.163,36 en € 79,87 per partner. De raming lag € 1,56 en € 0,61 lager; het vakantiegeld stijgt meer dan we raamden (+€ 4,88 en +€ 3,49 per maand).
- Bijstandsnormen per 1 januari 2027 (Rijksoverheid): € 1.448,05 en € 2.068,63; de raming was € 0,51 en € 0,73 hoger.
- Vermogensgrenzen zorgtoeslag en kindgebonden budget (€ 119.122 en € 158.748, gelijk aan de raming) en huurtoeslag (€ 39.480 en € 78.960, € 1 hoger).
- Kinderopvangtoeslag: de tabel 2027 (Rijksoverheid). Tot een toetsingsinkomen van € 71.903 96%; daarboven hoger dan in 2026. We rekenden tijdelijk met de tabel van 2026, dus gezinnen met opvang en een inkomen boven ongeveer € 60.000 krijgen nu meer (voorbeeld: twee werkenden met € 90.000 en € 70.000 en twee kinderen op de dagopvang: +€ 1.025 per jaar).
- ABP-premie 2027 (premietabel ABP): werknemersdeel 7,32% spaarpremie en 0,38% risicopremies boven € 19.900, en 0,25% nabestaandenrisico zonder franchise. Het parameterschema heeft één percentage en één franchise; 7,70% × (loon − € 19.900) + 0,25% × loon = 7,95% × (loon − € 19.274), precies gelijk voor lonen vanaf de franchise. Dat is het standaardwerknemersdeel voor wie in de nagebootste bevolking geen premie heeft opgegeven; wat de bezoeker invult verandert niet.
- Ondernemersaftrek: de bedragen stonden er al; bevestigd door Fiscale informatie 2027, hoofdstuk 8.

**Nog geraamd.** Kinderbijslag (de SVB toont op 18 december nog alleen 2026), de bedragen van het kindgebonden budget (nog niet in de Staatscourant), de vermogensgrens van de bijstand en de inkomensvrijstelling voor kinderen bij de huurtoeslag. Nog TODO: de AOW-franchise voor de jaarruimte 2027. `status` blijft `voorlopig` tot die er zijn.

**Effect.** Alleen 2027 (pagina Belastingplan 2027 en "Wat verandert er?"): AOW'ers +€ 58 tot +€ 73 per jaar, bijstand −€ 6, gezinnen met kinderopvang tot ruim € 1.000 meer. Geen rekenregel veranderd; golden (2026) gelijk, geen nieuwe `MODEL_VERSIE`.

### D-108 Pensioenregelingen van de grootste fondsen erbij, en UWV

Op verzoek van de eigenaar (19 december 2026): de grootste pensioenfondsen die nog ontbraken, en UWV. Als maat voor "groot" het aantal deelnemers (DNB, Jaargegevens individuele pensioenfondsen, bijgewerkt 18 september 2025; https://zoek.officielebekendmakingen.nl/dossier/blg-1249901.pdf), omdat dat zegt hoeveel bezoekers hun fonds zoeken. Erbij (bronnen in het databestand):

- **Horeca & Catering**, twee regels: horeca (voltijd 1.976 uur, 38 per week) en contractcatering (2.080 uur, 40 per week). Zelfde premie: 8,4% boven € 15.308 en 0,17% nabestaandenpensioen over het hele loon, beide tot € 52.294. De pagina van het fonds laadt alleen met JavaScript; gelezen in Chrome.
- **PFZW**: ziekenhuizen en ggz (cao: 50% van de PFZW-premie, dus 12,95% en 1,70% WIA-excedent, zoals VVT) en sociaal werk (12,9%, geen WIA-excedent, zoals kinderopvang).
- **PME**: maximaal 10,89% boven € 19.172 tot € 100.731 (`werknemerMaximaal`); het rekenvoorbeeld van PME (€ 3.357,17 bij € 50.000) staat als test.
- **Pensioen Schoonmaak**: per uur (`perUur`), 8,6% ouderdomspensioen plus 2,1% risicoproduct over uurloon tot € 40,04 min € 7,72.
- **PGB, alleen grafimedia**: maximaal 9,01% boven € 18.958 tot € 79.409. PGB heeft per sector een eigen premie; de andere sectoren nog niet. De premiegegevens zeggen niet hoe de franchise bij deeltijd gaat; we rekenen naar rato, zoals bij de andere fondsen.
- **UWV** (ondernemingsfonds): maximaal 9,71% van de grondslag (cao UWV art. 10.4), maximum € 137.800, voltijd 38 uur. Het fonds publiceert de franchise 2026 niet. Die is **berekend** volgens de regel in cao en reglement: franchise 2025 (€ 18.528) maal de collectieve salarisverhoging van 2025 (alleen 3,25% per 1 augustus 2025), naar boven afgerond = € 19.131. De bron zegt dat er zo bij. Vervangen zodra het fonds het bedrag noemt.

**Niet gelukt.** Levensmiddelen (BPFL) en de cao Gehandicaptenzorg (VGN): de sites weigeren automatische verzoeken; de AVV-tekst van de cao Gehandicaptenzorg in de Staatscourant noemt de premieverdeling niet. Jeugdzorg: de premieverdeling 2026 staat alleen op jeugdzorg-werkt.nl en is daar niet gevonden. Verder ontbreken nog Flexsecurity, Werk en (re)Integratie, Bakkers, Vlees, MITT, Ahold en Oak.

Zoeken: regelingen waarbij de zoekterm in de naam of het fonds staat, komen nu eerst ("uwv" zit ook in "bouwvakker"). "ziekenhuis" geeft ABP (umc) en PFZW (algemeen ziekenhuis). Geen rekenregel van het model veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-109 Belastingplan 2027: regels 2026 naast 2027, achtergrond ingeklapt, box 3 in 2029 een eigen tabblad

Op verzoek van de eigenaar (22 december 2026): "ook de wijziging van 2026 naar 2027 zien", box 3 in 2029 als aparte pagina naast het Scenariolab, en de grote lap tekst met context niet meteen zichtbaar.

- **Regels 2026 naast 2027.** De pagina rekende jouw situatie al met 2026 en 2027 (D-064), maar de tekst bovenaan beschreef alleen wat de Kamer aan het voorstel van het kabinet veranderde. Nieuw blok "Wat verandert er in de regels van 2026 naar 2027?" onder "Wat doet het plan met jou?": tarieven en schijfgrenzen, de maxima van de heffingskortingen, het hoogste aftrektarief van de hypotheekrente, box 3 (heffingsvrij vermogen, tarief, vaste rendementen), de maximale zorgtoeslag, de huurgrens, kindgebonden budget, kinderbijslag, AOW, bijstand en de Zvw-bijdrage. Alles komt uit de parameterbestanden (`site/src/lib/regelwijzigingen.ts`); de maximale zorgtoeslag rekent de engine (`zorgtoeslag` bij inkomen 0). Een sterretje als de bron van de sectie "Raming:" bevat; dat gaat per sectie, dus bij box 3 staat het ook bij het heffingsvrij vermogen, al is alleen het rendement op spaargeld geraamd. Geen kleur bij het verschil: een hoger tarief of een hogere grens is niet voor iedereen goed of slecht.
- **Achtergrond ingeklapt en onderaan.** De `uitleg` en de `noot` van een verkiezing staan nu in een dichtgeklapt blok "Achtergrond" onder "Belangrijk om te weten", ook bij een verkiezing met partijen. De lange toelichting onder de vergelijking met volgend jaar (wat we gelijk houden, wat voorlopig is) staat achter "Hoe is dit gerekend?"; dat geldt ook op Jouw situatie.
- **Box 3 in 2029 een eigen tabblad** (`/box3-<jaar>`, een pagina per bestand in `data/vooruitblik/`; het tabblad toont het nieuwste jaar). Vergeleken met het laatste jaar met parameters vóór dat jaar (nu 2027). Spaargeld en beleggingen staan bovenaan de pagina en zijn overgenomen uit de situatie; wat je daar verandert, geldt alleen voor die pagina, zodat de pagina ook werkt zonder eerst je hele situatie in te vullen. Het veld `box3Vooruitblik` in `verkiezing.yaml` is weg.

Geen rekenregel veranderd: golden gelijk, geen nieuwe `MODEL_VERSIE`.

### D-110 Regels 2026 naast 2027 in kleur: gunstig of ongunstig voor je inkomen

Op verzoek van de eigenaar (22 december 2026), in plaats van "geen kleur bij het verschil" uit D-109: maak duidelijk welk jaar hoger is, en laat positief en negatief voor het inkomen overal dezelfde kant op wijzen.

- Elke regel in `site/src/lib/regelwijzigingen.ts` zegt welke kant gunstig is voor je inkomen (`gunstig: "hoger" | "lager"`). Lager is gunstig bij de tarieven in box 1 en box 3, de vaste rendementen in box 3 en de Zvw-bijdrage. Hoger is gunstig bij de schijfgrenzen, de heffingskortingen, het aftrektarief van de hypotheekrente, het heffingsvrij vermogen, de toeslagen, de kinderbijslag, AOW en bijstand.
- Een pijltje ▲/▼ bij de waarde van volgend jaar zegt welk jaar hoger is. De kleur zegt of dat gunstig (groen) of ongunstig (rood) is, met dezelfde kleuren als de rest van de site (D-069: rood negatief, groen positief). Voor schermlezers staat "gunstig/ongunstig voor je inkomen" er in tekst bij. Een legenda staat boven de tabel.
- De bedragen bij "Waar komt het verschil vandaan?" kregen dezelfde kleuren: daar is het teken al het effect op je inkomen.
- Op een telefoon minder ruimte rond de tabellen, zodat de kolom van volgend jaar op 375 px past.

Geen rekenregel veranderd.

## Nieuw uiterlijk "Lichtblauw lint"

### D-111 Stijl "Lichtblauw lint" in plaats van "Papier"

De eigenaar vroeg op 22 december 2026 om voorbeelden met "Belastingdienst-achtige kleuren, maar niet helemaal". Er zijn vier varianten op de echte pagina's vergeleken, elk licht en donker, op telefoon en computer: Rijksblauw, Lichtblauw lint, Marine & oker en Staalblauw. De eigenaar koos Lichtblauw lint. De vier richtingen in `ontwerp/richtingen/` zijn daarmee niet gekozen.

- **Kopbalk.** De kop en het menu staan op een lichtblauwe balk (`--lint`, licht `#d7e7f6`, donker `#1a3050`). Het actieve tabblad is een gevuld blokje in de accentkleur. De browserbalk krijgt dezelfde kleur (`theme-color`).
- **Pagina.** Een witte pagina, met een dun randje (`--line`) om de kaarten in plaats van een schaduw. Accent `#0f4c81` (licht) en `#8cc0ee` (donker). De donkere weergave is diepblauw (`#0e151f`) in plaats van warm bruin-zwart. Hoeken iets ronder (6 px).
- **Letters.** Alles in Inter. Ook de koppen, de inleiding en het logo, dat 700 is in plaats van een cursieve serif. Source Serif 4 is verwijderd, ook uit de deelafbeeldingen.
- **Groen en rood ongewijzigd** (D-069), net als `--zero`, `--neutral` en de kleuren van box 1 en box 3, zodat de controle met de dataviz-validator blijft gelden.
- **Contrast nagerekend** (WCAG 2): alle tekstkleuren (gewoon, gedempt, accent, groen, rood) op pagina, kaart, `--soft` en `--accent-soft` minstens 4,5:1, ook groen en rood op de gekleurde vakjes van D-110. De tekst in de kopbalk en die op het actieve tabblad haalt dat ook. De rand van invoervelden is minstens 3:1 (licht 3,5:1, donker 3,3:1).
- **Afwijking van `docs/ONTWERP.md`.** Daar stond "niet hun blauw" (de overheid en de Belastingdienst). De eigenaar laat dat bewust los: kleuren in die richting mogen, maar niet hun exacte kleuren, en nog steeds geen Rijkslint, logo of letter. ONTWERP.md is daarop aangepast.

Ook aangepast: favicon, deelafbeeldingen en de controle op de donkere achtergrond in `scripts/schermafdrukken.ts`. Geen rekenregel veranderd.

## Betrouwbare prestatietest

### D-112 De snelste van 20 runs in de prestatietest

De test "rekent de hele populatie snel door" (HANDOFF §5.1: ruim onder 50 ms) faalde af en toe op GitHub Actions, met 50,7, 51,7 en 56 ms, terwijl dezelfde code op andere runs 27 ms haalde. Daardoor mislukten ook deploys naar GitHub Pages na een merge, en kreeg de eigenaar foutmails. Bijna alle mislukte runs sinds november kwamen door deze test.

De oorzaak was de meting, niet de code. De test nam het gemiddelde van 10 runs na één opwarmronde. Op een gedeelde server tellen pauzes door andere processen en garbage collection dan volledig mee, en de JIT-compiler was na één ronde nog niet klaar.

Nu warmt de test drie rondes op en neemt hij de snelste van 20 runs. Die maat volgt wat de code kost: tragere code is ook in de snelste run trager, maar een haperende server telt niet mee. De grens blijft 50 ms. Lokaal is de snelste run 10,5 ms en de mediaan 13,3 ms; de test toont beide.

## Uitkomst als rekensom

### D-113 De uitkomst op "Jouw situatie" als rekensom, met wat elke maand en één keer per jaar binnenkomt

De eigenaar vond het stuk met de uitkomst te druk: een lange zin boven het bedrag, zes vakjes van ongelijke hoogte en drie tegels met kleine tekst. Er zijn drie schetsen gemaakt (een optelling als tabel, een balk, een rekensom). De eigenaar koos de rekensom, zonder "meestal in mei/december" en zonder een vergelijking met volgend jaar (die staat al bij "Volgende stap"). Alleen dit blok is veranderd; de rest van de pagina blijft.

- **Rekensom bovenaan** (vervangt de zin van D-078): Bruto − Belasting − Pensioenpremie + Toeslagen (en basisinkomen) = wat je overhoudt, met het antwoord het grootst. "Belasting" betekent hetzelfde als in D-078 (box 1 en de Zvw-bijdrage). Bij alleen bijstand begint de som bij de netto bijstand, met de zin dat de gemeente de belasting betaalt. Op een telefoon staat het antwoord boven de som.
- **Per maand of per jaar.** Twee knoppen boven de som; standaard per maand. De lijstjes eronder veranderen niet mee: hun kopje zegt al hoe vaak het geld komt.
- **Afronding sluit.** De bedragen zijn hele euro's. Wat de afronding scheelt, gaat in de belasting (`site/src/lib/rekensom.ts`, met een test dat de som altijd klopt). Zo staat er nooit 7.381 − 1.904 − 409 = 5.069.
- **Twee lijstjes** (vervangen de vakjes van D-074, D-076 en D-101): "Elke maand op je rekening" (netto loon met het bruto eronder, terug van of bijbetalen aan de Belastingdienst, toeslagen) en "Eén keer per jaar" (vakantiegeld, 13e maand, bonus). Een totaal staat er alleen als alles op een loonstrook staat (`aansluiting`), net als de oude zin "Samen is dit het bedrag hierboven". De uitleg bij de eigen woning heet nu "hypotheekrenteaftrek" (was "hypotheekrente min eigenwoningforfait"); zonder aftrek blijft het "eigenwoningforfait".
- **Box 3** staat in een zin onder de lijstjes: "De box 3-belasting zit niet in het bedrag bovenaan" (D-076).
- **Kerncijfers** als drie kolommen met een lijn ertussen in plaats van tegels, met kortere uitleg. `docs/ONTWERP.md` noemt tegels en "het blok met kerncijfers" als standaardkeuzes om te vermijden.

Geen rekenregel veranderd.

### D-114 Drie kaders om de uitkomst

De eigenaar wilde zien wat een afgesloten stukje is. De uitkomst staat nu in drie kaders (`.kaart`, net als de rest van de pagina): de rekensom met de knop per maand / per jaar, de twee lijstjes met de zin eronder, en de kerncijfers. Zo is ook te zien dat de knop alleen bij de som hoort. De lijnen boven de lijstjes en de kerncijfers zijn vervallen; het kader scheidt nu.

## Test met echte partijen

### D-115 Tweede Kamerverkiezing 2025 als test, volgens de doorrekening van het CPB

Op verzoek van de eigenaar (26 december 2026): een tabblad per verkiezing met het effect van elk partijprogramma op je inkomen, getest op een echte verkiezing. Eerst stond alles op `concept`: alleen zichtbaar met `PUBLIC_VERKIEZINGEN_PREVIEW=1`. Sinds D-117 zijn alle tien partijen gepubliceerd. Een verkiezing zonder zichtbare partijen krijgt geen pagina.

- **Welke verkiezing.** De Tweede Kamerverkiezing van 29 oktober 2025. De eerstvolgende (Provinciale Staten, 17 maart 2027) gaat niet over inkomstenbelasting of toeslagen.
- **Welke partijen.** Alle tien die meededen aan Keuzes in Kaart 2027-2030: BBB, CDA, ChristenUnie, D66, GroenLinks-PvdA, JA21, NSC, SGP, Volt en VVD. SGP, Volt en JA21 kwamen er later bij, met nieuwe onderdelen in de engine (hieronder).
- **Bron.** Hoofdstuk 13 van het CPB, niet de programma's zelf (vertaalregel 7). De bedragen en paginanummers zijn op 26 december 2026 in de pdf zelf nagelezen. De codes van het CPB staan als commentaar in de bestanden.
- **Basispad.** De regels van 2026 plus de afwijkingen voor 2030 (`basispad.wijzigingen`). De bedragen van het CPB zijn in prijzen van 2026.
- **Zorgpremie in het basispad: € 2.250, een schatting.** Het CPB noemt de premie van 2030 niet. GroenLinks-PvdA (naar € 600) en de ChristenUnie (naar € 1.200) hebben dezelfde maatregel; de verschuiving is € 14,2 en € 8,5 miljard, wat op ongeveer € 2.100 wijst. De totale zorgtoeslag (€ 8,4 miljard) past bij ongeveer € 2.260, de verlaging bij Volt (€ 30,3 miljard naar € 330) bij ongeveer € 2.310. De standaardpremie stijgt evenveel mee.
- **Zorgpremie telt hier mee.** `effectVoorHuishouden` trekt een verandering van de nominale premie af, anders dan `besteedbaar` (D-093). GroenLinks-PvdA en andere partijen schrappen de zorgtoeslag en verlagen daarvoor de premie; zonder de premie zie je alleen het verlies.
- **Kinderopvang:** wijzigingen in de toeslag rekenen we niet door, want in het basispad van 2030 is de toeslag heel anders dan in 2026. Helemaal afschaffen (SGP en JA21) rekenen we wel door, met de regels van 2026 (D-117).
- **Nieuw in de engine, alleen voor scenario's:** `verzilverbareKorting`, `werknemersaftrek`, `uitkeringen.niveau`, `kindgebondenBudget.volgendeKinderen`, `kindgebondenBudget.ouderkopPerKind` en `kinderbijslag.maxKinderen`. Voor SGP, Volt en JA21 daarna ook: `kinderbijdrage` en `draagkrachtkorting` (SGP), `box1.splitsing` (SGP en JA21), `box1.schijvenPerRol` (Volt), `huishoudtoelage` (JA21) en `eigenWoning.forfait.losTarief` (JA21), elk een eigen module in `regels/`. De kinderbijdrage, de draagkrachtkorting en de huishoudtoelage gaan van `belasting` af, net als de verzilverbare korting. In de huidige wet doen ze niets (een test controleert dat voor 2026 en 2027); golden is gelijk, dus geen nieuwe `MODEL_VERSIE`.
- **Rekenvolgorde.** Een tarief in box 1 is nooit negatief: als de premies voor AOW'ers hoger zijn dan het tarief van de eerste schijf (de schijven van JA21 beginnen op 0%), is het tarief voor AOW'ers 0. Bij Volt en JA21 staan de premies vóór de nieuwe schijven, zodat ook de tussenstap per maatregel klopt. De draagkrachtkorting gaat ook van de belasting zonder eigen woning af, zodat het voordeel van de eigen woning niet te groot lijkt. `budgetneutraalViaTarieven` schaalt ook `schijvenPerRol`, en het tarief voor de kortingen in `belastingdeelKortingen` hangt af van de rol.
- **Rol in het huishouden (Volt).** `PersoonKenmerken.rol`: alleenstaand zonder partner, anders meestverdiener of minstverdiener. De meestverdiener heeft het hoogste ingevulde bruto inkomen; bij gelijke inkomens de eerste persoon. Volwassen thuiswonende kinderen rekenen als alleenstaande, zoals het CPB schrijft.
- **Splitsing (SGP en JA21).** Het belastbaar inkomen van beide partners (met de eigen woning) wordt opgeteld en ieder betaalt heffing over de helft; de aftrekposten met een maximaal tarief gaan ook voor de helft naar ieder. De heffingskortingen blijven op het eigen inkomen gebaseerd. Gesplitst wordt vóór box 3, en alleen als het minder box 1-belasting geeft. Bij JA21 staat dat zo bij het CPB ("mogen"); bij de SGP doen we hetzelfde, zodat beide partijen gelijk behandeld worden. Splitsen helpt als de partners in verschillende schijven vallen. Het kan ook nadeel geven: wie inkomen aan de partner overdraagt, houdt minder belasting over voor de eigen arbeidskorting (bij [€ 22.000, € 0] bij de SGP € 249). Dan splitsen we niet. "Met kinderen" (JA21) is een kind jonger dan 18. Bij de SGP is splitsen sinds D-118 verplicht (`partnersVerplicht`).
- **SGP, eigen invulling.** De kinderbijdrage geldt tot 18 jaar: het CPB noemt geen hoogste leeftijd, en de SGP schaft daarvoor de kinderbijslag en het kindgebonden budget af. Het inkomen voor de afbouw van de kinderbijdrage en de draagkrachtkorting is het gezamenlijke verzamelinkomen (het toetsingsinkomen). De draagkrachtkorting gaat van de box 1-belasting van de ouders af, niet van box 3. De lagere vermogensgrens van het kindgebonden budget (SGP_113) heeft geen effect, want dat budget vervalt.
- **JA21, eigen invulling.** Het inkomen voor de huishoudtoelage is bruto min pensioenpremie, box 1-belasting (met het losse forfait) en Zvw-bijdrage van de ouders, plus het box 3-inkomen en 5% van de WOZ-waarde. Thuiswonende kinderen van 19 jaar en ouder krijgen geen eigen toelage: het CPB zegt alleen "per lid van het huishouden". Bij het losse forfait vervalt de Wet Hillen-aftrek, want die verlaagt het forfait in box 1. De bijstand blijft netto gelijk (het CPB noemt geen wijziging; zekerheid `middel`).
- **Volt, eigen invulling.** De AOW houdt haar bruto bedrag (`nettoKoppeling.aow` false) en daalt 2%; de bijstand blijft netto gelijk en daalt 2%. De persoonsgebonden aftrek is `overigeAftrekposten.niveau` 0; daarmee vervallen ook de andere posten in die lijst (lijfrente, arbeidsongeschiktheidsverzekering). Sinds D-118 vervallen alleen de persoonsgebonden aftrek, de startersaftrek en de meewerkaftrek.
- **CDA, eigen invulling.** Het CPB noemt het nieuwe bedrag van de algemene heffingskorting niet. Wij kozen € 2.660 (AOW'ers € 1.329), zodat de kortingen en de schijven samen ongeveer € 4,3 miljard kosten, zoals bij het CPB. Daarbij rekenden we met de volle arbeidskorting vanaf € 43.500. Voor één huishouden geven we die vanaf een voltijds minimumloon (€ 29.736), met dezelfde aanname als bij de werkendenaftrek van D66. Achterhaald: sinds D-118 € 3.250 (AOW'ers € 1.605), met het bevriezen apart.
- **ChristenUnie, eigen invulling.** De AOW (−13%) en de bijstand (−13%, daarna +5%) dalen mee met het netto minimumloon als de algemene heffingskorting vervalt. Afgeleid uit € 34,8 miljard met dit effect en € 25,6 miljard zonder (SGP_185).
- **Heel Nederland:** de site toont bij deze verkiezing de koopkracht en armoede van het CPB zelf (tabel 1.4.3), niet onze eigen macrocijfers.

**Vergelijking met het CPB.** Onze uitkomsten per inkomensgroep hebben bij GroenLinks-PvdA, NSC en de VVD dezelfde richting. D66 valt bij ons duidelijk te gunstig uit: ozb, eigen risico, hogere prijzen en lagere lonen zitten er niet in. Dat geldt in mindere mate voor het CDA en de ChristenUnie. AOW-premie voor AOW'ers leverde bij ons ruim twee keer zoveel op als bij het CPB; sinds D-118 nog ongeveer anderhalf keer zoveel.

**SGP, Volt en JA21 per maatregel** (saldo voor de overheid in miljard euro, maatregel apart op het basispad; tussen haakjes het CPB). Alle toetsgevallen van het handoff-document kloppen tot op de cent; de verschillen hieronder komen uit de bevolking van het model en de volgorde van rekenen, niet uit de nieuwe code.

- SGP: kinderbijdrage −13,8 (−16,5), kinderbijslag en kindgebonden budget +8,5 (+9,2), kinderopvangtoeslag +5,7 (+6,3), draagkrachtkorting −20,7 (−27,9), algemene heffingskorting +24,4 (+25,6), splitsing −4,0 (−4,4), tarieven −1,6 (−1,6), AOW-premie +3,8 (+1,2), AOW en bijstand −0,2 (−0,6), huurtoeslaggrenzen +0,6 (+1,0). Na D-118: algemene heffingskorting +25,0, splitsing −3,9, AOW-premie +1,9.
- Volt: huishoudtoelage −55,5 (−59,9), toeslagen +20,4 (+24,6), forfait −3,3 (−3,8), Wet Hillen +0,5 (+0,6). Schijven, kortingen en premies kun je alleen samen vergelijken, omdat ons tarief van de eerste schijf de premies al bevat: +40,0 (+31,8). Lager uitgevallen: hypotheekrenteaftrek +7,6 (+16,0) en uitkeringen +1,0 (+3,4; in de bevolking zitten weinig mensen met bijstand of WIA). Hoger: aftrekposten +7,1 (+3,3), vooral de mkb-winstvrijstelling. Na D-118: aftrekposten +5,1; schijven, kortingen en premies samen +39,9.
- JA21: huishoudtoelage −33,1 (−40,4), toeslagen +26,1 (+33,6), box 3 −1,1 (−0,7; D-117), heffingskortingen apart +66,1 (+82; zonder dat AOW en bijstand netto meegaan +74). **Premies, schijven, splitsing en kortingen samen: ongeveer +7 bij ons, −11 bij het CPB** (apart op het basispad: box 1 +6,9 met netto-koppeling, +6,7 met bruto inkomens vast, zie D-117; als stap na de huishoudtoelage +5). Bij ons betalen huishoudens met dit deel dus meer belasting, bij het CPB minder; een verschil van ongeveer € 18 miljard. Het zit bijna helemaal bij huishoudens met een AOW'er: hun box 1-belasting stijgt bij ons € 7,9 miljard, bij de andere huishoudens daalt die € 0,3 miljard. Uitgezocht in D-117. Ondernemersaftrek en mkb-winstvrijstelling +4,2 (+2,5). Na D-118: heffingskortingen apart +66,0.

**Open vragen voor de eigenaar** (uit een onafhankelijke controle; niet aangepast, omdat ze afwijken van het handoff-document of de tabel "Volgens Box1lab" veranderen). Alle zeven zijn besloten en uitgewerkt in D-118:

1. **SGP, AOW en bijstand (SGP_185).** Het CPB schrijft "zonder doorwerking op de hoogte van de bijstands- en AOW-uitkeringen". Wij houden de AOW bruto gelijk, maar de bijstand netto gelijk, zoals het handoff-document zegt. Met ook de bijstand bruto gelijk: +25,1 in plaats van +24,4 (CPB +25,6), en een alleenstaande in de bijstand gaat er dan € 2.761 op achteruit in plaats van € 631.
2. **AOW-premie voor AOW'ers** levert bij ons ongeveer drie keer zoveel op als bij het CPB (SGP +3,8 tegen +1,2; ChristenUnie +6,2 tegen +2,1). Een mogelijke oorzaak: in de wet zijn de kortingen van AOW'ers lager omdat ze geen AOW-premie betalen, en bij ons blijven die kortingen gelijk. Laten we ze meegroeien met de premie, dan komt het model dicht bij het CPB (SGP +1,8, ChristenUnie +2,6). Of dat de bedoeling van de partijen is, staat er niet bij.
3. **SGP, splitsing.** Bij het CPB is de splitsing verplicht ("worden opgeteld en vervolgens aan elk van de partners voor de helft toegekend"). Wij splitsen alleen als dat voordeel geeft.
4. **Volt, aftrekposten.** `overigeAftrekposten.niveau` 0 schrapt ook de lijfrente en de arbeidsongeschiktheidsverzekering (samen € 2,0 van de € 2,9 miljard). Het CPB noemt voor gezinnen € 0,9 miljard, wat past bij alleen de persoonsgebonden aftrek. Per huishouden in de voorbeelden geen effect.
5. **Basispad (patch).** De algemene heffingskorting gaat naar € 3.082, maar die voor AOW'ers blijft € 1.556; in dezelfde verhouding als nu zou dat ongeveer € 1.522 zijn.
6. **Maximaal aftrektarief.** Bij de SGP blijft het 37,44%, terwijl de tweede schijf 37,12% wordt. Bij de ChristenUnie (patch) blijft `ondernemers.aftrekMaxTarief` 37,44%, terwijl CU_177 33,3% noemt; bij de hypotheekrente is dat wel toegepast.
7. **CDA, bevriezen van de kortingen (CDA_103, € 7,6 miljard)** is niet apart gemodelleerd: het zit in de keuze voor € 2.660 (hierboven). Bevriezen raakt ook de arbeidskorting en de alleenstaande-ouderenkorting, dus de verdeling over huishoudens is anders.

**Publicatie.** Op 31 december 2026 heeft de eigenaar alle tien partijen laten publiceren (D-117), terwijl de open vragen hierboven toen nog openstonden. Dat was een bewuste keuze. Dezelfde dag zijn ze besloten en uitgewerkt (D-118).

### D-116 Controle door een onafhankelijke AI-agent in plaats van een tweede persoon

Besluit van de eigenaar (31 december 2026), voor de Tweede Kamerverkiezing 2025: geen vier-ogen-principe met een tweede persoon. De controle doet een onafhankelijke AI-agent: een aparte sessie die alleen leest en rekent, elke maatregel naast de bron legt en de toetsgevallen opnieuw uitrekent (zoals bij PR #76).

- Het mechanisme blijft: `vierOgen` blijft `true`, en een partij kan alleen `gepubliceerd` zijn met `gecontroleerd_door`. Daar komt dan "een onafhankelijke AI-agent" te staan, en de site toont "Gecontroleerd door een onafhankelijke AI-agent." Zo ziet een bezoeker wie er controleerde.
- Niet `vierOgen: false`: dan meldt de pagina "Niet onafhankelijk gecontroleerd", en dat klopt niet als er wel een aparte controle was.
- Na elke wijziging aan een partijbestand opnieuw een controle door een AI-agent, voordat de wijziging gepubliceerd wordt.

### D-117 JA21: waar het verschil met het CPB vandaan komt

Vraag van de eigenaar (31 december 2026): zoek het verschil bij JA21 uit (D-115) en geef advies. Alles hieronder met bruto inkomens vast (zonder netto-koppeling), zoals de lasten bij het CPB. Bronnen: H13 (p. 296-306) en H11 (p. 143) van Keuzes in Kaart, en het databestand van het CPB (figuur 11.1).

**De rekenregels per persoon kloppen.** De toetsgevallen kloppen tot op de cent, en een rekensom met de hand bij € 40.000 (werknemer) geeft hetzelfde als het model. Bij JA21 betaalt een werknemer met € 25.000 tot € 60.000 meer belasting (tot +€ 1.700 bij € 30.000), iemand met € 100.000 of meer minder. Een AOW'er met € 25.000 tot € 150.000 betaalt € 1.700 tot € 4.400 meer. Het CPB schrijft hetzelfde: de middeninkomens gaan erop achteruit, en gepensioneerden "ondervinden een behoorlijke daling van de koopkracht".

**Box 1 per maatregel** (miljard euro voor de overheid; tussen haakjes het CPB):

|                                                            | Model | CPB   |
| ---------------------------------------------------------- | ----- | ----- |
| Kortingen afgeschaft (JA21_103 tot en met 107), apart      | +74,1 | +81,9 |
| Daarna: premies weg, nieuwe schijven, splitsing (JA21_101) | −67,4 | −93,2 |
| Samen                                                      | +6,7  | −11,3 |

- In welke volgorde het CPB rekent, staat er niet bij. Met de kortingen eerst lijkt het patroon het meest op dat van het CPB.
- Per korting (elk apart): arbeidskorting +40,7 (+37,5), algemene heffingskorting +24,9 (+35,3), ouderenkorting +5,7 (+6,5), combinatiekorting +1,1 (+1,7), alleenstaande-ouderenkorting +0,6 (+0,9).
- Van het verschil van € 18 miljard zit +€ 7,6 miljard bij huishoudens met een AOW'er en −€ 0,8 miljard bij de andere.
- Het totaal van box 1 in het model past bij CBS en de Miljoenennota (kalibratierapport). In de bevolking zitten 14,4 miljoen personen met een inkomen, ook 2,0 miljoen thuiswonende kinderen met een bijbaan of baan. Met de openbare stukken kunnen we het verschil niet verder verklaren: het CPB rekent met eigen microdata voor 2030 (meer AOW'ers, hogere inkomens) en publiceert geen uitsplitsing van JA21_101 naar groepen.

**Koopkracht** (mediaan, effect van het pakket, % per jaar):

|                   | Alle | 1-20% | 21-40% | 41-60% | 61-80% | 81-100% | AOW'ers              |
| ----------------- | ---- | ----- | ------ | ------ | ------ | ------- | -------------------- |
| CPB (figuur 11.1) | +0,4 | +2,1  | +1,1   | −0,3   | −0,2   | +0,5    | "behoorlijke daling" |
| Model             | 0,0  | +3,1  | +0,9   | −0,3   | −1,2   | −0,5    | +0,5                 |

- Bij de AOW'ers gaat het model de andere kant op dan het CPB. Ze betalen meer belasting, maar de huishoudtoelage maakt dat meer dan goed (gemiddeld +9,9% van het besteedbaar inkomen). Het CPB noemt juist de toelage, "die voor gepensioneerden snel afbouwt", als oorzaak van de daling. Het CPB zegt niet hoe het "netto-inkomen" voor de afbouw precies berekent. Wij nemen bruto min pensioenpremie, box 1-belasting en Zvw-bijdrage, zonder de toelage zelf. Dit is het belangrijkste open punt: de bedragen voor AOW'ers bij JA21 zijn waarschijnlijk te gunstig, niet te ongunstig, zoals D-115 eerst zei.
- **Box 3 (JA21_109) is fout vertaald.** Het CPB schrijft "verlaagt het tarief in box 3 naar 32% en schaft het heffingsvrij inkomen af": een lastenverlichting van € 0,7 miljard. Met "heffingsvrij inkomen" bedoelt het CPB de vrijstelling in het box 3-stelsel van het basispad (2030), niet het heffingsvrij vermogen van nu (€ 59.357). Wij schrappen dat heffingsvrij vermogen, en dan wordt het een verzwaring van € 1,9 miljard. Alleen het tarief naar 32%: −€ 1,1 miljard, dicht bij het CPB. Daarmee komen ook de groepen 41-100% dichter bij het CPB (−0,0, −0,8 en −0,2).
- **Kinderopvangtoeslag.** Bij JA21 en de SGP schrappen we die, terwijl we kinderopvang bij de andere partijen niet doorrekenen (D-115). Op de mediaan per groep maakt dat weinig uit (tot 0,2 punt), maar voor een gezin met kinderopvang veel (zie B hieronder).
- De rest van het verschil in groep 61-100% is niet verklaard. Mogelijk zitten er effecten op lonen en prijzen in (bij JA21 bij het CPB −0,3 en −0,1 procentpunt per jaar) en maatregelen die wij niet doorrekenen.

**Advies en besluit.** De eigenaar koos (31 december 2026) voor opties A tot en met F uit de pull request van fase 48, en: geen contact met het CPB.

- **A. Box 3:** alleen het tarief naar 32%; het heffingsvrij vermogen blijft. Effect −€ 1,1 miljard (CPB −€ 0,7 miljard voor tarief en vrijstelling samen). Zekerheid `middel`.
- **B. Kinderopvangtoeslag:** eerst uitgevoerd (niet meer doorrekenen bij JA21 en de SGP) en daarna teruggedraaid na de controle door de AI-agent (D-116). Voor het voorbeeldhuishouden met kinderopvang (€ 45.000 en € 35.000, twee kleine kinderen, € 18.000 opvang) gaf dat bij de SGP +€ 6.145 per jaar in plaats van −€ 9.731, en bij JA21 +€ 500 in plaats van −€ 15.376. Dat is misleidend. Ons advies ("klein effect") ging over de mediaan per groep, en dat was voor deze gezinnen niet juist. Wie de toeslag helemaal afschaft, rekenen we dus wel door, met de regels van 2026 (bij de SGP € 5,7 miljard; CPB € 6,3 miljard). De toelichting zegt dat het verlies in 2030 groter kan zijn. Wijzigingen in de toeslag rekenen we bij de andere partijen nog steeds niet door.
- **C. Huishoudtoelage voor AOW'ers:** zonder het CPB te vragen hebben we de meest logische lezing gezocht. Met de bedragen en grenzen die het CPB noemt, krijgt een AOW-paar met samen € 48.000 bruto als huurder € 12.149 toelage (met een koophuis van € 350.000: € 4.449), en een alleenstaande AOW'er houdt de volle € 12.100 tot € 25.000 netto. Elke redelijke lezing van "netto-inkomen" (ook bruto) geeft dan voordeel voor de meeste AOW'ers. Een andere vertaling zou een bedrag of grens vragen die het CPB niet noemt, en die verzinnen we niet. Dus: de regels letterlijk, zekerheid `laag`, en een toelichting die het verschil met het CPB noemt. In de bevolking van het model gaat 57% van de huishoudens met een AOW'er erop vooruit. Het CPB noemt als eerste oorzaak van de daling dat de netto AOW lager wordt; bij ons daalt die netto maar 1% (JA21_151). Ook daar kan een deel van het verschil zitten.
- **D. Box 1:** het restverschil blijft staan, met uitleg bij de maatregel "drie schijven". De site toont voor heel Nederland al de cijfers van het CPB.
- **E. Onze macrocijfers schalen naar die van het CPB:** niet gedaan. Bij deze verkiezing toont de site onze macrocijfers niet, dus schalen verandert niets wat een bezoeker ziet; per huishouden ook niet. Het zou alleen het verschil verbergen.
- **F. Publicatie:** alle tien partijen gepubliceerd, met `gecontroleerd_door: een onafhankelijke AI-agent` (D-116). Bij JA21 houden we onze eigen uitkomst aan (besluit van de eigenaar), met een noot bovenaan de partij (nieuw veld `noot`, met "let op" op de dichte kaart) dat we op een andere uitkomst komen dan het CPB, vooral voor AOW'ers.
- **Na de controle door de AI-agent** ook verbeterd: CDA_154 staat op p. 234; bij de ChristenUnie blijft de grens van de villataks € 1.350.000 ("de huidige hoogste schijfgrens"), wat de site nu ook zegt; de omschrijving van GroenLinks-PvdA noemt de hogere alleenstaande-ouderenkorting; bij D66 telt ook het eigenwoningforfait niet mee voor het inkomen; bij JA21 staan drie maatregelen erbij onder "niet meegenomen" (JA21_202, 203 en 204). `cpb.nietGepubliceerd` blijft beschikbaar voor een verkiezing waarbij niet alle partijen er staan.

### D-118 De zeven open vragen uit D-115: besluiten en uitwerking

Besluit van de eigenaar (31 december 2026): bij alle zeven open vragen uit D-115 de aanbevolen keuze. Geen contact met het CPB. Bedragen in miljard euro voor de overheid, steeds de maatregel apart ten opzichte van het basispad; tussen haakjes het CPB.

1. **SGP, bijstand bruto gelijk (SGP_185).** We volgen de tekst van het CPB ("zonder doorwerking op de hoogte van de bijstands- en AOW-uitkeringen"): ook `uitkeringen.nettoKoppeling.bijstand` is `false`. Algemene heffingskorting afgeschaft: +24,4 → +25,0 (+25,6). Een alleenstaande in de bijstand: −€ 631 → −€ 2.761; een alleenstaande ouder in de bijstand +€ 15.717 → +€ 12.562; een gezin in de bijstand +€ 3.415 → +€ 749.
2. **AOW-kortingen schalen mee met de AOW-premie (rekenregel).** De kortingen voor AOW'ers (`staffelAow` van de algemene heffingskorting, arbeidskorting en combinatiekorting, de ouderenkorting en de alleenstaande-ouderenkorting) horen bij de eerste schijf zonder AOW-premie. Nieuwe parameter `heffingskortingen.aowGrondslag` met het tarief van de eerste schijf en de AOW-verlaging van het jaar zelf (2026: 35,75 en 17,9; 2027: 35,84 en 17,9; een test controleert per jaarbestand dat ze gelijk zijn aan `box1`). Het basispad van de verkiezing zet het tarief op 35,36, net als zijn eerste schijf (zie punt 5). Voor een AOW'er gaan alle kortingen keer `(T − v) / (T − g)` (`aowKortingFactor`). Daarin is `T` het tarief uit de grondslag, `v` de AOW-verlaging van het scenario en `g` die uit de grondslag. In de wet is de factor 1.
   - Het tarief komt bewust uit de grondslag, niet uit het scenario. Een eerste versie gebruikte het tarief van het scenario. De controle (D-116) liet zien dat de factor dan ontspoort als een scenario de eerste schijf dicht bij de AOW-verlaging zet (bij 18% een factor 180), en terugvalt naar 1 bij een eerste schijf van 0%.
   - SGP (verlaging 13,9, factor 1,23): AOW-premie +3,8 → +1,85 (+1,2).
   - ChristenUnie (11,9, factor 1,34): +5,6 → +2,8 (+2,1).
   - **Eigen afleiding, niet uit de wet.** De ouderenkorting en de alleenstaande-ouderenkorting bestaan alleen voor AOW'ers, en de wet geeft er één bedrag voor. Dat ook die meegroeien, volgt uit dezelfde gedachte: met AOW-premie krijgt de korting ook een AOW-deel. Daardoor is de ouderenkorting bij de ChristenUnie in het hele programma € 3.852 in plaats van € 2.867, en bij de SGP € 2.616 in plaats van € 2.128,50; dat staat bij die maatregelen. Zonder deze twee kortingen mee te laten groeien, zou de AOW-premie ongeveer +3,2 (SGP) en +4,6 (ChristenUnie) opleveren. Ook de knop in het Scenariolab laat de ouderenkortingen meegroeien.
   - Bij Volt en JA21 (premies afgeschaft, verlaging 0) is de factor 2,0: de kortingen van AOW'ers worden zo groot als die van anderen. Omdat die partijen alle kortingen afschaffen, verandert hun totaal niet. Wel verandert de verdeling over de maatregelen: apart "premies" bij Volt +4,3 → −0,4 en bij JA21 +13,4 → +8,2. Voor AOW-huishoudens schuift het effect per maatregel daardoor tussen "premies", de nieuwe schijven en "heffingskortingen". Een alleenstaande AOW'er bij Volt gaat er bij "premies" nu € 971 op vooruit (eerst −€ 1.408), en bij de schijven minder (€ 478 in plaats van € 2.822). Dat staat bij die maatregel.
   - In het Scenariolab werkt de knop voor de AOW-verlaging nu ook op de kortingen van AOW'ers.
3. **SGP, splitsing verplicht (SGP_181).** Nieuwe waarde `partnersVerplicht` voor `box1.splitsing`: partners splitsen altijd, ook als dat meer belasting geeft. JA21 blijft `partnersMetKinderen` (een keuze, alleen bij voordeel). SGP: −3,97 → −3,89 (−4,4). Bij de voorbeeldhuishoudens geen verschil. Een AOW'er met € 25.000 en een partner met € 10.000 betaalt ruim € 1.000 meer.
4. **Volt, aftrekposten (Volt_111).** `overigeAftrekposten` werkt nu per post: het effect is de som van de posten in de basis min die in het scenario, steeds keer de niveau-knop (basis en scenario van hetzelfde jaar).
   - Het CPB noemt "onder meer de zelfstandigenaftrek, mkb-winstvrijstelling en persoonsgebonden aftrek".
   - Van de overige posten schrappen we de persoonsgebonden aftrek, en daarnaast de startersaftrek en de meewerkaftrek, die bij de zelfstandigenaftrek horen. Samen is dat € 0,93 miljard; het CPB noemt € 0,9 miljard voor gezinnen.
   - De lijfrentepremieaftrek en de aftrek voor een arbeidsongeschiktheidsverzekering blijven.
   - Maatregel apart: +7,1 → +5,1; Volt totaal +17,3 → +15,2.
5. **Basispad, algemene heffingskorting voor AOW'ers.** De rekenregel van 2 lost dit niet op, omdat in het basispad de AOW-verlaging gelijk blijft. Daarom staat het in het basispad zelf: € 3.082 × (35,36 − 17,90) / 35,36 = € 1.522, met afbouw −6,398% × dezelfde verhouding = −3,159%. In 2026 geeft dezelfde som € 1.555 en −3,195%, dus de verhouding past bij de wet.
   - Een AOW'er krijgt in het basispad € 34 minder korting.
   - Bij de meeste partijen gaan AOW-huishoudens er daardoor ten opzichte van het basispad iets op vooruit (tot € 34 per AOW'er), omdat ze in het partijprogramma al geen belasting meer betalen of hun korting anders is.
   - Alleen de algemene heffingskorting is aangepast. De arbeidskorting en de combinatiekorting voor AOW'ers volgen de verhouding van 2026 (0,499 in plaats van 0,494), omdat het basispad die kortingen niet verandert. Dat scheelt hoogstens enkele euro's.
6. **Maximaal aftrektarief.**
   - SGP: `eigenWoning.aftrekMaxTarief` en `ondernemers.aftrekMaxTarief` naar 37,12%, het tarief van de nieuwe tweede schijf (tarieven: −1,61 → −1,58).
   - ChristenUnie: `ondernemers.aftrekMaxTarief` naar 33,3% ("aftrekposten zijn aftrekbaar tegen dit tarief", CU_177, p. 268; tarieven: −6,43 → −6,21).
   - Bij andere partijen die de schijven veranderen (CDA, D66, GroenLinks-PvdA, JA21, VVD) blijft het aftrektarief 37,44%. Daarover ging de vraag niet; dat blijft zo tot de eigenaar er iets over besluit.
7. **CDA, bevriezen apart (CDA_103, p. 243).** Nieuwe maatregel `bevriezen`: de niveau-knop van de algemene heffingskorting, arbeidskorting, ouderenkorting en alleenstaande-ouderenkorting keer 0,917. Dat is vier jaar inflatie van 2,2%, de inflatie (cpi) in het basispad van het CPB (tabel 11.2.1, p. 143), net als bij de huurtoeslaggrenzen van de SGP. De jonggehandicaptenkorting zit niet in het model.
   - Daarna is de algemene korting opnieuw gekozen: € 3.250 (AOW'ers € 1.605, in de verhouding van het basispad). Kortingen, bevriezing en schijven komen dan samen op −4,25, met de volle arbeidskorting vanaf € 43.500 zoals in D-115. Het CPB komt op −4,3: CDA_101 −10,2, 102 +0,4, 103 +7,6, 105 −3,4 en 108 +1,3. Let op: de tabel op p. 246 staat in de tekstversie één regel verschoven; de bedragen komen uit de tekst per maatregel.
   - Na de bevriezing is de algemene korting € 2.980, iets onder de € 3.082 van het basispad. Dat past bij "verlaagt de maximale algemene heffingskorting". De arbeidskorting is dan hoogstens € 4.585 en de ouderenkorting € 1.376.
   - De bevriezing apart levert bij ons +5,5 op (+7,6).
   - CDA totaal: −6,8 → −6,3.
   - De arbeidskorting voor AOW'ers (€ 2.498) volgt nog de verhouding van 2026.

**Golden tests** blijven gelijk: in de wet is de factor van 2 precies 1, de splitsing staat uit en de overige aftrekposten zijn in basis en scenario gelijk. `MODEL_VERSIE` 0.11.0, vanwege het Scenariolab (punt 2) en de berekening per post (punt 4).

**Partijen per voorbeeldhuishouden** (veranderd ten opzichte van fase 49):

- **SGP:** bijstand (punt 1); AOW (punt 2): alleenstaand −€ 818 → −€ 173, paar −€ 2.506 → −€ 1.463; topinkomen −€ 64 (punt 6).
- **ChristenUnie:** AOW alleenstaand +€ 1.422 → +€ 1.813, paar +€ 3.719 → +€ 5.380.
- **CDA:** werkenden € 60 tot € 190 minder voordeel, AOW-huishoudens € 34 tot € 90 en WW € 320 meer.
- **Alle partijen:** AOW-huishoudens hoogstens € 34 per AOW'er (punt 5).

**Controle (D-116).** Een onafhankelijke AI-agent heeft de wijziging nagerekend. Hij vond de ontsporende factor (punt 2), het bedrag van CDA_102 (+0,4, niet +0,5), teksten die niet meer klopten (CDA, SGP, Volt, ChristenUnie, changelog, D-115) en een ontbrekende test voor de berekening per post. Alles is aangepast. Een tweede controle vond nog kleinere punten: het tarief van de grondslag in het basispad (nu 35,36), een afrondingsfout bij de ChristenUnie, de uitleg bij "premies" en enkele teksten. Ook die zijn aangepast. De punten over de ouderenkortingen (punt 2), de verhoudingen voor AOW'ers (punt 5 en 7) en het aftrektarief bij andere partijen (punt 6) staan hierboven als eigen keuze of open punt.

### D-119 Een andere zorgpremie door beleid telt mee in de bevolkingscijfers

Voorbereiding op het vergelijken van partijen met de blokken van het Scenariolab (plan van de eigenaar, 31 december 2026: fase 51 rekenkern, fase 52 verkiezingenpagina, fase 53 scenariolab).

- **Probleem.** De nominale zorgpremie hoort niet bij `besteedbaar` (D-093). Voor één huishouden telt een verandering van de premie door beleid wel mee (`effectVoorHuishouden`, D-115), maar in `simuleer` niet. Bij de ChristenUnie, GroenLinks-PvdA, NSC en Volt zagen de effecten per inkomensgroep, de winnaars en de Gini er daardoor uit alsof alleen de zorgtoeslag verdween. Zij verlagen de premie met € 15,5, € 24,4, € 24,4 en € 28,4 miljard (alle volwassenen samen, in het model).
- **Rekenregel.** Nieuw: `verschilBesteedbaar(a, b)` = verschil in `besteedbaar` min verschil in `zorgpremie`. `simuleer` gebruikt dat voor de decielen, de brede groepen en de winnaars, en de Gini rekent met het besteedbaar inkomen van de basis plus dat verschil. De armoede telde de premie al mee (`metrics/armoede.ts`). Het saldo verandert niet: de premie is geen post van de overheid. De partijen betalen een lagere premie meestal uit een hogere inkomensafhankelijke bijdrage. Die betaalt vooral de werkgever, maar AOW'ers en zelfstandigen betalen hem zelf. Die stijging zit niet in het model (bij de ChristenUnie, GroenLinks-PvdA en NSC staat dat bij de maatregel; bij Volt staat het er niet bij). De winst voor AOW'ers en zelfstandigen is daardoor te groot, en daarmee ook een deel van de verschuiving naar "vooruit" hieronder.
- **Golden** blijft gelijk: in de presets en het Scenariolab verandert de premie niet. `MODEL_VERSIE` 0.12.0.
- **Partijen (tegen het basispad)**, aandeel personen achteruit / vooruit, eerst zonder en dan met de premie:
  - ChristenUnie: 15% / 66% → 4% / 92%; Gini 0,2163 → 0,2115; laagste inkomensgroep +4,9% → +10,4%.
  - GroenLinks-PvdA: 33% / 55% → 11% / 82%; Gini 0,2031 → 0,1961; laagste groep +4,1% → +12,7%, hoogste −5,4% → −2,8%.
  - NSC: 83% / 10% → 16% / 51%; Gini 0,2268 → 0,2186; laagste groep −6,7% → +1,9%.
  - Volt: 67% / 20% → 25% / 58%; Gini 0,2120 → 0,2037; laagste groep +3,0% → +13,0%.
  - De andere zes partijen veranderen de premie niet en blijven gelijk.
- **Op de site** waren deze cijfers nog niet te zien: bij de verkiezingen van 2025 staat de koopkracht van het CPB. Ze komen in beeld in fase 52.

### D-120 Verkiezingen: alle partijen op een rij en twee naast elkaar

Fase 52 van het plan van 31 december 2026 (zie D-119). De eigenaar koos: een overzicht van alle partijen en daaronder twee partijen naast elkaar, allebei tegen het basispad, met een kolom voor het verschil; het basispad is ook te kiezen; het saldo tonen met uitleg.

- **Alle partijen op een rij.** Per partij: voor jou per jaar, de koopkracht van het CPB (als die er is), het saldo voor de overheid, het aandeel personen achteruit en vooruit, de armoede en de Gini. Het basispad staat bovenaan als ijkpunt.
- **Twee naast elkaar** (vervangt de oude tabel "Twee partijen naast elkaar"). Bovenaan de tabel van eerst (voor jou, de koopkracht van het CPB), nu ook met de cijfers van Box1lab eronder, ook als er CPB-cijfers zijn. Daarna de blokken van het Scenariolab: per groep (zes indelingen, D-094), winnaars en verliezers, de voorbeeldhuishoudens, netto inkomen en marginale druk (drie lijnen: basispad en de twee keuzes), wie de belasting betaalt (keuze tussen de twee) en de posten van de overheid. Grafieken naast elkaar hebben dezelfde schaal; de tabellen hebben een kolom "Verschil" (keuze 2 min keuze 1).
- **Standaard** de eerste twee partijen in de lijst met doorgerekende maatregelen (BBB heeft er geen en valt dus over).
- **Bevolkingscijfers tijdens de build** (`site/src/lib/verkiezingen.ts`): per partij en voor het basispad alles wat het Scenariolab van een doorrekening laat zien (`samenvatUitkomst`, nu in `site/src/lib/samenvatting.ts`, ook gebruikt door de rekenwerker). Geen rekenwerk in de browser voor de bevolking; de voorbeeldhuishoudens en de lijnen rekenen wel in de browser.
- **Voorbeeldhuishoudens en lijnen** tellen een andere zorgpremie mee, net als `effectVoorHuishouden` (D-115) en de bevolkingscijfers (D-119). De rij "Jij" staat er alleen als je je eigen situatie hebt ingevuld.
- **Saldo met uitleg.** Bij de posten: alleen de maatregelen die we per huishouden doorrekenen; de dekking (bedrijven, uitgaven, zorg) en wat onder "Niet meegenomen" staat zitten er niet in; een lagere zorgpremie betalen partijen meestal uit een hogere inkomensafhankelijke bijdrage, die niet in het model zit, ook niet voor AOW'ers en zelfstandigen die hem zelf betalen; het CPB is leidend. Na de controle (D-116): deze zin was eerst te stellig ("betaalt de werkgever"), en de derde lijn heeft nu punten in plaats van streepjes, zodat hij ook zonder kleur te onderscheiden is van het basispad.
- **Gedeelde blokken.** `components/blokken/Groepen.svelte` en `Posten.svelte` met één kolom (Scenariolab) of twee (verkiezingen); het Scenariolab gebruikt ze nu ook, zonder verschil op het scherm. `StavenDivergent` kreeg `maxWaarde` (zelfde schaal), `Lijnen` een derde soort lijn (`tweede`, oranje gestreept) en `WieBetaalt` de teksten `nuNaam` en `scenarioNaam` en een plek voor een keuze boven de grafiek.
- **Telefoon.** Een verborgen hulptekst in een tabelkop ontsnapte aan het schuifvak en maakte de pagina 31 px te breed. De tabellen in de nieuwe blokken hebben daarom `position: relative`; de hulptekst is weg, want de uitleg onder elke tabel zegt wat het verschil is.
- **Browsertest.** `verkiezingen/tweede-kamer-2025` staat nu in de lijst met pagina's (ook de controle op horizontaal scrollen), met een controle op het overzicht en de blokken.

### D-121 Scenariolab: partijprogramma's als voorstel, tegen het basispad

Fase 53 van het plan van 31 december 2026 (zie D-119 en D-120). De eigenaar koos: de partijen ingeklapt onder "Begin bij een voorstel"; standaard tegen het basispad, met een knop voor het huidige jaar; een balk zegt waartegen je kijkt.

- **Welke verkiezingen.** `labVerkiezingen` in `site/src/lib/verkiezingen.ts`: verkiezingen met gepubliceerde partijen, geen akkoord en geen voorbeeld. Nu alleen de Tweede Kamerverkiezing van 2025. Het basispad volgt dezelfde regel als op de verkiezingenpagina.
- **Vertrekpunt.** Het lab rekent tegen het huidige jaar (`params`) of tegen het basispad van een verkiezing. De rekenwerker houdt per sleutel een eigen basis (`kiesBasis`; "nu" of het id van de verkiezing), op dezelfde nagebootste bevolking, met de toeslagen geschaald zoals op de verkiezingenpagina. Simuleren en budgetneutraal maken rekenen tegen het gekozen vertrekpunt. Het lab laat met de basispad-basis dezelfde cijfers zien als de verkiezingenpagina (D66: −€ 24,5 miljard, 5% achteruit, 91% vooruit; tegen 2026: −€ 26,7 miljard en 89% vooruit).
- **Kiezen.** Een partij kiezen zet het scenario op basispad plus programma en het vertrekpunt op het basispad. Een gewoon voorstel kiezen of "Terug naar huidig" zet het vertrekpunt terug op het huidige jaar. "Vergelijk met 2026" en "Vergelijk met het basispad" veranderen alleen het vertrekpunt, niet het scenario.
- **De balk** boven de uitkomsten zegt welk programma je bekijkt (of een aangepast programma), waartegen je vergelijkt, en welke maatregelen je niet met een knop kunt instellen (een parameter die geen knop is en niet in de schijventabel staat, bijvoorbeeld splitsing of de huishoudtoelage). Die blijven gelden als je iets anders aanpast.
- **Deellink.** De scenariocode kreeg een optioneel veld `b` met het id van de verkiezing; de wijzigingen staan dan op haar basispad (`codeerScenario(w, b)`, `basisVanScenario`). Oude links zonder `b` werken zoals eerst. Een link met een onbekende verkiezing geeft een melding en het huidige stelsel.
- **Zorgpremie.** De voorbeeldhuishoudens, de lijnen en "Wat betekent dit voor jou?" tellen een andere zorgpremie mee in het verschil (D-119); "Te besteden" blijft zonder premie (D-093), met een regel voor de premie eronder als die verandert. In de gewone voorstellen verandert de premie niet, dus daar verandert niets.
- **Verkiezingenpagina.** Bij elke partij een link "Open … in het Scenariolab" met de code van het programma.
- **Browsertest.** D66 kiezen geeft "tegen het basispad" en een link met `b`; "Vergelijk met 2026" werkt.
- **Controle (D-116).** Een onafhankelijke AI-agent heeft de drie fasen nagelopen en de cijfers van D-119 en D-121 nagerekend; geen blokkerende fouten. Aangepast na zijn punten:
  - De voorbeeldhuishoudens, "Jij" en de lijnen in het lab maken het huishouden nu met de parameters van het vertrekpunt, net als de verkiezingenpagina. Eerst scheelde dat bij huishoudens in de bijstand tot € 17 per jaar (ChristenUnie, paar met kinderen in de bijstand: € 4.597 in het lab, € 4.613 op de pagina).
  - In de tabel van de voorbeeldhuishoudens en bij de lijnen staat een zin als de zorgpremie verandert; de kolommen met het besteedbaar inkomen zijn zonder premie, het verschil met premie.
  - De zin over de zorgpremie bij de overheid staat er alleen als de premie verandert, en zegt nu ook dat AOW'ers en zelfstandigen de inkomensafhankelijke bijdrage zelf betalen.
  - De balk noemt het jaar van het basispad uit de verkiezing, en bij "vergelijk met 2026" het verschil tussen 2026 en het basispad (de premie van € 2.250 is een schatting, geen vastgesteld beleid).
  - Een partij zonder doorgerekende maatregelen (BBB) is in het lab niet te kiezen en krijgt geen link naar het lab; anders leek het basispad het programma van BBB.
  - Bij het wisselen van vertrekpunt staat er "Bezig met rekenen…".

### D-122 Jaarovergang naar 2027: bevolking en kalibratie

Fase 54, het eerste deel van de jaarovergang (plan van de eigenaar, 1 januari 2027). De eigenaar koos: de site gaat nu al naar 2027, met de bedragen die nog niet officieel zijn als raming gemarkeerd; de verkiezing van 2025 houdt de bevolking en de kalibratie van haar eigen jaar (2026), ook in het Scenariolab; het tabblad Belastingplan 2027 wordt "Wat veranderde er in 2027". Deze fase maakt alleen de bevolking; de site rekent nog met 2026.

- **Nieuwe bestanden.** `data/kalibratie/2027.yaml`, `data/populatie/spec-2027.yaml` (kopie van 2026, zaad 2027), `data/populatie/2027.json` en `docs/kalibratie-2027.md`. De bevolking van 2026 blijft staan en blijft gelijk: de verkiezing van 2025 rekent ermee.
- **Nieuwste CBS-cijfers** (geraadpleegd 1 januari 2027). Nieuwer dan in 2026: de decielgrenzen van het besteedbaar inkomen (83934NED, 2025 voorlopig) en de topinkomens (83931NED, 2025 voorlopig). Nog geen nieuwer jaar: huishoudens (71486ned, 1 januari 2026), woningen (82900NED, 1 januari 2025), inkomensbestanddelen en pensioenpremie (84493NED, 2024), vermogen (83834NED, 1 januari 2025).
- **Indexatie per bronjaar.** Omdat de bronnen nu uit verschillende jaren komen, heeft `indexatie` een factor per jaar (`factoren: [{ vanafJaar, factor }]`) in plaats van één factor. Van 2024 naar 2027: 1,053 × 1,043 × 1,038 = 1,14; van 2025: 1,043 × 1,038 = 1,0826 (cao-loon marktsector, CPB MEV 2027, nog de nieuwste raming). Het kalibratiescript kiest per bron de factor van haar jaar. Voor 2026 staat er één factor (1,0983, zoals eerst); die bevolking verandert dus niet.
- **Werkgeverslasten bij de topinkomens** horen bij het CBS-jaar: nu de premies van 2025 (19,72% tot € 75.860, CPB MEV 2027, bijlage 17). De verhouding pensioenpremie werkgever ÷ werknemer blijft die van 2024 (84494NED heeft geen nieuwer jaar).
- **Toeslagen.** Dienst Toeslagen heeft nog geen schatting voor 2027. Daarom de schatting voor 2026 maal de groei van 2026 naar 2027 in de begrotingen 2027: zorgtoeslag € 6,93 mld (VWS), huurtoeslag € 5,85 mld (VRO), kinderopvangtoeslag € 6,10 mld (SZW). Het kindgebonden budget niet zo: de begroting van SZW rekent met de snellere afbouw uit wetsvoorstel 36 923, dat is aangehouden. Daar € 4,7 mld × de tabelcorrectiefactor 1,026 = € 4,82 mld; de € 66 extra per kind zit daar niet in. De aantallen ontvangers zijn die van de schatting voor 2026. De bron begint met "Raming:".
- **Controle.** De loon- en inkomensheffing plus premies volksverzekeringen uit de Miljoenennota 2027 (€ 166,1 mld); box 3 nog de raming voor 2026 (€ 10,5 mld), want voor 2027 is geen aparte raming gevonden; het rapport zegt dat nu zonder jaar. Armoede ter vergelijking: 2,6% personen en 2,3% kinderen (CPB, raming 2027).
- **De uitkomst** (rapport 2027): alle marges kloppen na herweging; belasting box 1 € 154,2 mld (99% van de Miljoenennota zonder box 3; in 2026 104%), armoede 4,0% (2026: 4,1%), Gini 0,217 (2026: 0,222).
- **CI.** `npm run kalibreer -- --controle` zonder jaar controleert nu elk jaar met kalibratiedoelen, want de site gebruikt straks twee bevolkingen. `npm run kalibreer` zonder jaar maakt het nieuwste jaar.
- **Golden tests** ongewijzigd: de site en de engine rekenen nog met 2026.

### D-123 Jaarovergang naar 2027: de laatste officiële bedragen

Fase 55 van de jaarovergang (zie D-122). Op 1 januari 2027 opgezocht bij de officiële bronnen; nieuwssites met bedragen voor 2027 alleen gebruikt om de officiële publicatie te vinden.

- **Kinderbijslag per 1 januari 2027**: € 304,88, € 370,21 en € 435,54 per kind per kwartaal (Staatscourant 2026, 45674). Het tweede halfjaar blijft een raming (tweede halfjaar 2026 × 1,026): de kinderbijslag stijgt per 1 juli met de prijsindex en de SVB maakt dat in juni bekend.
- **Kindgebonden budget**: € 2.716 per kind, € 743 en € 990 voor kinderen van 12 tot 16 en van 16 of 17, € 3.505 voor een alleenstaande ouder, € 9.650 voor partners (Staatscourant 2026, 43045). Dat is € 2.580 × 1,026 plus de € 68 uit artikel 3, zevende lid; de raming rekende met € 66 en kwam op € 2.713. De doorlopende wettekst op wetten.overheid.nl per 1 januari 2027 noemt € 2.784, nog eens € 68 meer. Voor 2026 gaven mededeling en wettekst allebei € 2.580, het bedrag na de verhoging; daarom volgen we de mededeling en houden we de wettekst voor een fout bij het bijwerken.
- **Vermogensgrens bijstand**: € 8.265 voor een alleenstaande en € 16.530 voor een alleenstaande ouder of gehuwden (Normenbrief 1 januari 2027).
- **AOW-franchise pensioenrekening**: de Belastingdienst heeft het Overzicht cijfers levensverzekeringen 2027 nog niet gepubliceerd. Het bedrag in artikel 3.127, derde lid, was in 2026 gelijk aan de AOW-franchise van artikel 18a, derde lid, Wet LB (€ 19.172); daarom de voorlopige franchise van 2027 uit V&A 26-008 van de Belastingdienst, € 19.892, als raming. Daarmee is de laatste `TODO: bron nodig` weg.
- **Nog geraamd**: de vrijstelling voor het inkomen van kinderen in de huurtoeslag (nog niet gepubliceerd; de wet op wetten.overheid.nl is nog die van 2026) en de rendementen op banktegoeden en schulden in box 3 (pas begin 2028). `status` blijft `voorlopig`.
- De bevolking van 2027 is opnieuw gemaakt, want de kalibratie rekent met de parameters van 2027. Golden tests ongewijzigd (die rekenen met 2026).

### D-124 Jaarovergang naar 2027: pensioenregelingen

Fase 56 van de jaarovergang (zie D-122). `data/pensioenregelingen/2027.yaml` heeft dezelfde regelingen en zoekwoorden als 2026. Op 1 januari 2027 per fonds opgezocht; bij een document waarvan de link op een id staat in plaats van op het jaar, is het jaar in het document zelf nagekeken.

- **Met de bedragen van 2027**: ABP (spaarpremie 7,32% en opslagen 0,38% boven € 19.900, risicopremie nabestaandenpensioen 0,25% over het hele loon; de premie staat sinds 2027 in drie delen), PFZW (franchise € 17.932, WIA-excedentpremie 3,17% boven € 82.543) voor de ziekenhuizen (cao tot en met 31 januari 2027), BPL, Detailhandel (de nieuwe regeling: werknemer maximaal 25% van 24,75%), StiPP (uurbedragen die het fonds voorlopig noemt), Schoonmaak, Schilders en PGB Grafimedia (tot de overgang op 1 juni 2027).
- **Raming** (`Raming:` vooraan in de bron, met de reden): Pensioenfonds Vervoer (nieuwe regeling per 2027, franchise en maximumloon nog niet definitief), bpfBOUW (geen document voor 2027 gevonden), PMT, PME en Horeca & Catering (hun sites weigeren geautomatiseerd lezen of hebben JavaScript nodig; we omzeilen dat niet), Architecten en UWV (nog niet gepubliceerd). Daar blijven de delen van 2026 staan. Bij PFZW VVT en GGZ is de verdeling 50%-50% uit een cao die we voor 2027 niet konden nagaan (GGZ: de cao liep tot en met 31 juli 2026), en bij kinderopvang en sociaal werk de verdeling van 2026; de PFZW-bedragen zelf zijn die van 2027.
- De rekenhulp meldt bij een regeling met `Raming:` in de bron dat nog niet alle bedragen bekend zijn, zoals de site ramingen bij de parameters noemt. Een test eist dat een regeling met dezelfde delen als vorig jaar als raming staat.
- Zichtbaar vanaf de overstap naar 2027 (fase 57); de site rekent nu nog met 2026. Geen enginewijziging, golden ongewijzigd.

### D-125 Jaarovergang naar 2027: de site rekent met 2027

Fase 57 van de jaarovergang (zie D-122), met de keuzes van de eigenaar van 1 januari 2027.

- **Jaar van de site**: `JAAR = 2027` in `site/src/lib/data.ts`. De calculator, het lab, de voorstellen en de uitleg rekenen met de parameters, de bevolking, de kalibratie en de pensioenregelingen van 2027. Preset "Huidig 2027".
- **Verkiezing 2025 op haar eigen jaar**: een basispad rekent met de nagebootste bevolking en de kalibratie van zijn eigen jaar als die er zijn (`bevolkingsjaar` in `site/src/lib/verkiezingen.ts`), anders met die van de site (zoals D-063 voor een plan van volgend jaar). De Tweede Kamerverkiezing van 2025 (basispad 2026) geeft daardoor dezelfde cijfers als voor de overstap. Ook het voorbeeld (fictief, basispad 2026).
- **Lab**: een verkiezing met een andere bevolking geeft het lab de url en de kalibratie mee (`LabVerkiezing.bevolking`). De rekenwerker laadt die bevolking (~1,6 MB) pas als je een partij uit die verkiezing kiest, één keer, en bouwt het basispad daarop; dan zijn de cijfers in het lab gelijk aan die op de verkiezingenpagina. "Vergelijk met 2027" rekent op de bevolking van 2027. De build zet `data/populatie-<jaar>.json` neer voor elk jaar met een kalibratie.
- **"Wat veranderde er in 2027"**: het aangenomen plan van het jaar van de site (`terugblik`) toont vorig jaar naast dit jaar: wat het voor jou deed en de regeltabel, in de verleden tijd. Het tabblad heet zo via `menu` (maximaal 26 tekens in plaats van 24; op een telefoon loopt het tabblad over drie regels, dat past). De achtergrond noemt het plan bij zijn naam. Zo blijft het tot het Belastingplan 2028 er na Prinsjesdag is. Op Jouw situatie staat bij de volgende stap geen bedrag meer, want er is nog geen volgend jaar.
- **Voorbeeldhuishoudens**: de drie met een modaal inkomen verdienen € 50.000 (modaal 2027, CPB MEV 2027, raming). Daardoor veranderen in `engine-2026.json` alleen die drie voorbeelden; kalibratie, scenario's en oplosser van 2026 zijn gelijk.
- **Golden**: nieuw `engine-2027.json`; de test controleert 2026 en 2027. Huidig 2027: armoede 3,98%, Gini 0,217.
- **Gini per land**: `npm run gini:landen -- 2015` (ongeveer tien jaar). Er vallen twee landen af met alleen een cijfer uit 2014 (Timor-Leste, Soedan); Nederland blijft 25,7 (2021).
- Geen wijziging in de rekenregels, dus `MODEL_VERSIE` blijft 0.12.0.

### D-126 Landkeuze en één gedeelde stijl met OpenTaxLab

Besluit van de eigenaar (1 januari 2027): de Franse versie heet OpenTaxLab en staat in een eigen repo (`Tiniepriest/opentaxlab`) met een eigen adres. Onderaan elke pagina kiest de bezoeker een land. De stijl van beide sites komt uit één versie. Uitwerking:

- **Bron van de stijl:** `site/src/styles/` in deze repo: `tokens.css` (kleuren, lettertype, randen), `global.css` (bouwstenen) en `kader.css` (kopbalk, tabbladen, voet; stond in `Base.astro`).
- **Verspreiding:** de build maakt daar `/stijl.css` van (`site/src/pages/stijl.css.ts`). OpenTaxLab laadt dat bestand in de browser. Beide sites staan op tiniepriest.github.io, dus er gaat geen verzoek naar een andere site. Een wijziging geldt na de deploy van Box1lab voor allebei, zonder iets te doen in de andere repo. Bezoekers kunnen door de cache zo'n tien minuten de oude stijl zien.
- **Afgevallen:** een kopie (loopt uiteen), een gedeeld pakket (vraagt elke keer een update) en een geplande build (GitHub zet die uit na 60 dagen zonder activiteit).
- **Let op:** een klasse hernoemen of weghalen raakt ook OpenTaxLab. De browsercontrole bewaakt het adres en de belangrijkste klassen. Een nieuw lettertype moet ook in OpenTaxLab worden toegevoegd; het lettertypebestand zelf wordt niet gedeeld.
- **Geen zichtbaar verschil op Box1lab:** de schermafdrukken van voor en na de verplaatsing zijn vergeleken.
