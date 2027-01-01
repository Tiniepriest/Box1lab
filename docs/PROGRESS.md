# Voortgang

## Fase 0: Opzet — klaar (PR #1)

- [x] Repository-structuur (§6), npm-workspaces
- [x] Astro + Svelte + TypeScript, lege homepagina met designtokens en donkere modus
- [x] ESLint, Prettier, Vitest
- [x] CI (lint, format, typecheck, test, build) op elke push en pull request
- [x] Deploy naar GitHub Pages bij elke push naar `main`
- [x] `CLAUDE.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`
- [x] `prototype/` ongewijzigd toegevoegd
- [ ] Lege site online: gebeurt automatisch zodra de eigenaar PR #1 merget

## Fase 1: Engine naar TypeScript — klaar (PR #2)

- [x] `packages/engine`: één module per regeling, metrics apart, simulatie, oplosser, inkomenscurves
- [x] Alle getallen in `data/parameters/2026.yaml`, `data/kalibratie/2026.yaml`, `data/populatie/spec-2026.yaml`
- [x] Schemavalidatie met leesbare foutmeldingen; `npm run valideer` in CI
- [x] Scenario's als lijst wijzigingen; 6 presets in `data/presets/`
- [x] Pariteit met het prototype: alle cijfers uit HANDOFF §2, plus exacte golden tests op posten, decielen, voorbeeldhuishoudens, curves en oplosser
- [x] Eigenschapstests (huidig = nul verschil, netto stijgt met bruto, niveau-knoppen), prestatie: 2,6 ms per scenario
- [x] `docs/JAARLIJKSE-UPDATE.md` en `docs/NIEUWE-REGELING.md`

## Fase 2: Engine correct maken — klaar (PR #3)

- [x] Alle bedragen 2026 gecontroleerd tegen officiële bronnen (Belastingdienst, Dienst Toeslagen, SVB, Rijksoverheid); zie D-014
- [x] Zorgtoeslag, huurtoeslag (nieuwe lineaire methode 2026), kindgebonden budget en kinderopvangtoeslag exact volgens de rekenpublicaties 2026, getest met hun rekenvoorbeelden
- [x] AOW-varianten van arbeids- en combinatiekorting, alleenstaande-ouderenkorting, ouderenkorting gecorrigeerd
- [x] Eigenwoningforfait-tabel, villataks, Wet Hillen, aftrekbeperking; eigen woning in het belastbaar en toetsingsinkomen
- [x] Netto-koppeling per uitkeringssoort; Zvw-bijdrage AOW'ers; kinderbijslag naar leeftijd
- [x] Unit tests per regeling (50), golden tests op de nieuwe engine, eigenschapstests inclusief bekende armoedeval-punten
- [x] Verschillen met de prototype-baseline verklaard (D-020)
- [x] Bekend probleem (te veel toeslag in de populatie) opgelost in fase 3

## Fase 3: Populatie en kalibratie — klaar (PR #4)

- [x] Populatie offline gegenereerd uit de CBS-huishoudenscellen 2026 (4.024 huishoudens) en herwogen met begrensde raking naar 32 marges (CBS, Dienst Toeslagen); `npm run kalibreer`
- [x] Kalibratierapport `docs/kalibratie-2026.md`
- [x] Alle schaalfactoren 1,00 (eis 0,9–1,1); decielgrenzen besteedbaar inkomen binnen 0,2% van CBS (eis 5%)
- [x] Meerderjarige thuiswonende kinderen met eigen inkomen, belasting en zorgtoeslag
- [x] Kalibratiedoelen vervangen door officiële bronnen; hypotheekrente uit CBS
- [x] CI controleert of de populatie actueel is (`npm run kalibreer:controle`)

## Fase 4: Site MVP — klaar (PR #5)

- [x] Pagina's Home, Jouw situatie, Scenariolab, Methodiek, Over
- [x] Gedeeld invoerformulier (§3.3) met privacy, lokaal onthouden en wissen
- [x] Calculator: waterval bruto → netto, marginale en effectieve druk, € 100 extra, curves, plek in Nederland
- [x] Lab met alle functies van het prototype; scenario delen via de link; rekenen in een Web Worker
- [x] Methodiek met automatisch kalibratierapport en bronnenlijst uit het parameterbestand
- [x] Lighthouse 98–100 op alle pagina's; 375 px zonder horizontaal scrollen; licht en donker gecontroleerd
- [x] Browsercontrole en schermafdrukken in CI

## Fase 5: Content en delen — klaar (PR #6)

- [x] Voorstellengalerij met 8 voorstellen, elk met eigen pagina, uitleg en "open in het lab"
- [x] 5 uitlegartikelen met interactief voorbeeld
- [x] Deelafbeeldingen (Open Graph) per voorstel en algemeen
- [x] Scenario vergelijken met een voorstel
- [x] Browsercontrole uitgebreid naar alle nieuwe pagina's; Lighthouse 99–100

## Fase 6: Verkiezingsmodule — klaar (PR #7)

- [x] Schema per partij met bron (paginanummer), zekerheid en toelichting; controle in CI, ook voor concepten
- [x] Vier-ogen-principe: `gepubliceerd` alleen met controleur; previewbuild voor concepten
- [x] Pagina per verkiezing: effect op jouw huishouden per maatregel, bronnen, niet meegenomen, macrobeeld en effect per inkomensgroep
- [x] Methodiek in `docs/METHODIEK-VERKIEZINGEN.md`
- [x] Alleen fictieve testpartijen; pagina niet in het menu en `noindex`

## Fase 7: Afronding — klaar (PR #8)

- [x] Changelog-pagina `/wijzigingen` uit `data/changelog.yaml`, gecontroleerd tegen de modelversie
- [x] "Meld een fout" met een ingevuld GitHub-formulier, onderaan elke pagina en bij alle uitkomsten
- [x] Besluiten eigenaar vastgelegd: geen analytics, geen licentie, GitHub Pages (D-049 t/m D-051)

## Fase 8: verbeterlijst van de eigenaar — bezig

Punten 1–8 en 10–13 uit de lijst van 27 oktober 2026 (9, netto invullen, valt af).

- [x] 8a: "weet ik niet" weg (2), extra per jaar (3), zzp zonder vakantiegeld (4), "anders" weg (5), situatie onthouden per tabblad met nieuwe privacytekst (7b), sitemap (12), bron overige aftrekposten (13)
- [x] 8b: bijstandsnorm (1), zzp-aftrekposten (8), pensioenpremie (6), herweging
- [x] 8c: jouw situatie in lab, voorstellen en calculator (7, 11)
- [x] 8e: pensioenpremie zelf invullen; in de bevolking volgens CBS per inkomensgroep en leeftijd (D-062)
- [x] 8d: cijfers 2027 (10), voorlopig. Bijwerken als de definitieve bedragen er zijn (november en december 2026), zie D-061

## Fase 9: Belastingplan 2027, twee routes — klaar

- [x] Verkiezingsmodule geschikt voor routes naar een akkoord (D-063)
- [x] Pagina `/verkiezingen/belastingplan-2027` met de routes PRO en Volt en JA21, BBB en SGP; link op de home
- [ ] Bijwerken na het debat (4 november), een akkoord en de stemming (12 november)

## Fase 10: indeling van de site — klaar

Voorstellen van 2 november 2026, alle goedgekeurd (D-064).

- [x] 10a: menu in twee lagen met tabbladen, "Belastingplan 2027" in het menu, Voorstellen onder het Scenariolab
- [x] 10b: je situatie links op elk tabblad (kolom "Gerekend met jouw situatie", op een telefoon een balk bovenaan)
- [x] 10c: één pagina voor 2027 (stap 1 kabinetsplan, stap 2 routes), volgende stap op Jouw situatie, hoofdknop op de home

## Fase 11: verbeteringen na een kritische blik — klaar

Punten 1, 2, 3, 6, 7 en 9 van 2 november 2026 (4, 5 en 8 niet).

- [x] 11a: bedragen 2027 geraamd met de wettelijke indexatie (3, D-065). Bijwerken als de officiële bedragen er zijn (november en december 2026)
- [x] 11b: uitkomst in beeld op een telefoon (1), modaal als voorbeeld (2), deelplaatje en deelknop (6), titels voor zoekmachines (7), lichtere pagina Jouw situatie (9) (D-066)

## Fase 12: vlaktaks als voorbeeld — klaar

- [x] Vlaktaks 35% boven € 24.000 in plaats van 40% boven € 18.000, oud adres stuurt door (D-067)

## Fase 13: de top van de inkomensverdeling — klaar

- [x] Topinkomens volgens CBS: Pareto-staart in de bevolking, herweging op personen boven € 100.000 en € 200.000, hun inkomen en de winst van zelfstandigen (D-068)

## Fase 14: nieuw uiterlijk — klaar

- [x] Stijl "Papier": warm papier, vlakken zonder rand, Source Serif 4 en Inter, ook in donkere modus (D-069)
- [x] Groen voor erop vooruit, rood voor erop achteruit, gecontroleerd op kleurenblindheid (D-069)

## Fase 15: Belastingplan 2027 bijgewerkt — klaar

Voorstellen 8, 9 en 10 van 2 november 2026, bijgewerkt met de Kamerbrief van 3 november (D-070).

- [x] Stap 1 per onderdeel: waar komt het verschil tussen 2026 en 2027 vandaan
- [x] Derde route: het kabinet met ChristenUnie en 50PLUS (amendement Grinwis en Van Brenk, € 347 miljoen koopkracht)
- [ ] Bijwerken na het debat (4 november) en de stemming (12 november): basispad wordt wat is aangenomen

## Fase 16: scenariolab — klaar

Voorstellen 1, 2 en 14 van 2 november 2026 (D-071).

- [x] Negatieve belasting (Friedman) als knop
- [x] Basisinkomen per volwassene als knop, zo simpel mogelijk
- [x] Lab zonder blokken vol nullen zolang er niets veranderd is

## Fase 17: wat als — klaar

- [x] "Wat als…?" op Jouw situatie: opslag, een dag minder werken, samenwonen, een kind erbij (voorstel 13, D-072)

## Fase 18: box 3 — klaar

Voorstellen 11 en 12 van 2 november 2026 (D-073).

- [x] Box 3 (forfaitair) in de berekening, 2026 en 2027; spaargeld, beleggingen en schulden apart in het formulier
- [x] Vermogen in de nagebootste bevolking volgens CBS; box 3-knoppen in het lab
- [ ] Bijwerken als het nieuwe box 3-stelsel (uiterlijk 2029) vastligt, en de percentages 2027 officieel zijn

## Fase 19: loonstrook — klaar

- [x] Netto maandloon, en vakantiegeld, 13e maand en bonus apart, om met de loonstrook te vergelijken (D-074)

## Fase 20: hypotheekrente per maand — klaar

- [x] Hypotheekrente per maand invullen, met een rekenhulp uit schuld en rentepercentage (D-075)

## Fase 21: box 3 apart van wat je overhoudt — klaar

- [x] Het bedrag bovenaan Jouw situatie zonder box 3-belasting; box 3 als eigen regel eronder (D-076)

## Fase 22: situatie onthouden — klaar

- [x] Standaard onthouden op dit apparaat; uitzetten kan (D-077)

## Fase 25: van bruto naar wat je overhoudt — klaar

- [x] Bruto inkomen, betaalde belasting en zorgverzekering (en toeslagen) boven de zin bovenaan (D-078)

## Fase 27: wie betaalt de belasting? — klaar

- [x] Staafgrafiek box 1 en box 3 per inkomensgroep in het Scenariolab, met vinkjes voor box 1 en box 3 en een streepje voor nu (D-080)
- [ ] Vraag aan de eigenaar: de decielen overal zonder de box 3-belasting indelen? (zie D-080)

## Fase 29: verschil met nu — klaar

- [x] "Verschil met nu" in de grafiek over wie de belasting betaalt: per huishouden per jaar (D-081)

## Fase 30: uitkeringen en toeslagen in het verschil — klaar

- [x] Derde laag "Uitkeringen en toeslagen" bij "Verschil met nu" (D-082)

## Fase 31: Belastingplan 2027 aangenomen — klaar

- [x] 2027 volgens het plan dat de Tweede Kamer op 12 november aannam: derde en vierde nota van wijziging, amendementen 42 en 80 (D-083)
- [x] Pagina "Belastingplan 2027" zonder routes; tekst over het aangenomen plan op de pagina, de home, Jouw situatie en het deelplaatje
- [x] Correctie in D-082: het verschil met "Wie gaat erop vooruit" komt alleen door de indeling in groepen
- [x] Officiële bedragen van de Belastingdienst (Fiscale informatie 2027): heffingskortingen, eigen woning, box 3; ook zorgtoeslag, zorgpremie en huurtoeslag (8 december, D-103)
- [x] Eerste Kamer nam het plan op 15 december ongewijzigd aan; teksten op de pagina, het deelplaatje en de bronnen bijgewerkt (D-107)
- [x] Officieel per 18 december (D-107): AOW (SVB), bijstandsnormen, vermogensgrens zorgtoeslag, kindgebonden budget en huurtoeslag, tabel en uurprijzen kinderopvangtoeslag, ABP-premie
- [ ] Nog geraamd: kinderbijslag (SVB nog niet gepubliceerd), bedragen kindgebonden budget (Staatscourant), vermogensgrens bijstand, inkomensvrijstelling kinderen huurtoeslag; nog TODO: AOW-franchise lijfrente
- [ ] Huurtoeslag 2027: de inkomensvrijstelling voor kinderen nakijken (nog raming); de pagina van Volkshuisvesting noemt ook "voordeel sparen en beleggen € 5.674", nagaan wat dat voor de vermogenstoets betekent

## Fase 32: noot over box 3 — klaar

- [x] Korte noot op de pagina Belastingplan 2027: box 3 verandert in 2027 bijna niet, het toptarief komt in 2029 (D-084)

## Fase 33: box 3 in 2029 — klaar

- [x] Rekenvoorbeeld "Box 3 in 2029" naast stap 1 op de pagina Belastingplan 2027, met eigen rendementen (D-085); sinds D-109 een eigen tabblad
- [ ] Na de Eerste Kamer: de regels in `data/vooruitblik/box3-2029.yaml` controleren; de bedragen voor 2029 met inflatiecorrectie zodra bekend

## Fase 34: verkoopbedrag in box 3 in 2029 — klaar

- [x] Bedrag dat je verkoopt in plaats van het vinkje; alleen de winst op dat deel telt (D-086)

## Fase 36: later verkopen is later betalen — klaar

- [x] Zin onder de uitkomst van box 3 in 2029 over koerswinst bij verkoop (D-087)

## Fase 37: rekenregels na de expertreview — klaar

- [x] Geen 8% vakantiegeld op een pensioen per maand (D-088, E1)
- [x] Box 3 in het verzamelinkomen voor de kortingen; onbenut belastingdeel van box 3 af; partners verdelen voordelig (E2, E3)
- [x] Tariefsaanpassing voor ondernemersaftrek en mkb-winstvrijstelling; bij de eigen woning over de rente (E4)
- [x] Kinderopvangtoeslag alleen als alle ouders werken (E5)
- [x] Huurtoeslag: vraag naar een zelfstandige woning; huurgrens onder 21 (E6)
- [x] AOW vanzelf vanaf de AOW-leeftijd, ook naast werk (E7)
- [x] Vermogensgrens bijstand (E8)
- [x] AOW-vakantiegeld per halfjaar (E9)
- [ ] SVB-bedragen vakantiegeld 2026 nakijken (nu uit MAX Vandaag en Knab; svb.nl was niet bereikbaar)
- [ ] December: vermogensgrens bijstand 2027 (nu raming); huurgrens jongeren 2027 is officieel (D-103)

## Fase 38: Jouw situatie na de expertreview — klaar

- [x] Hetzelfde bedrag in de curve als bovenaan; Belastingplan-tabel zegt "na zorgpremie" (D-089, E10)
- [x] Bedrag per maand als grootste getal; alleen die regel wordt voorgelezen
- [x] Voorstellen: wat de overheid kost of oplevert, één neutrale kleur
- [x] 50%-lijn in de marginale druk, tabellen bij de lijngrafieken
- [x] Foutmelding per veld, vorige uitkomst blijft staan
- [x] Wat-als-labels, geen baby bij AOW, "geen koopkrachtcijfer", wat er niet in zit
- [x] Randen van invoervelden 3:1, kleine tekst 14px, knoppen als groep
- [x] Content-Security-Policy en een controle op verzoeken naar andere sites; deploy draait alle controles

## Fase 39: formulier in een smalle kolom — klaar

- [x] Vraag boven het veld als het formulier smal is (container query in plaats van schermbreedte, D-090)
- [x] Uitlegregels bij pensioenpremie en hypotheekrente weg; kortere labels

## Fase 40: licht of donker — klaar

- [x] Knop rechtsboven; keuze in localStorage, anders de instelling van het apparaat (D-091)

## Fix: zorgpremie en scenariolab (model 0.7.0) — klaar

- [x] Zorgpremie nergens meer van `besteedbaar`; kalibratie rekent met het CBS-begrip, bevolking ongewijzigd (D-093)
- [x] Lab: jouw situatie en de voorbeeldhuishoudens zonder gedragseffect (`statisch`)
- [x] "Wat betekent dit voor jou?": alle regels, zodat ze optellen tot "Te besteden"

## Lab: brede groepen en voorbeeldhuishoudens — klaar

- [x] Effect per inkomensbron, huishouden, leeftijd, wonen, toeslagen en vermogen, via knoppen in het blok "Wie gaat erop vooruit of achteruit?" (D-094)
- [x] Voorbeeldhuishoudens met een naam in plaats van P10–P99; vijftien soorten
- [x] "Vergelijk met een voorstel" weg
- [x] Tooltips en hover: binnen de grafiek, naast de rij, blijven staan bij tikken; banden per rij; percentages in de gestapelde balk; punten en verschil bij de lijnen (D-096)
- [x] Staafgrafieken: waarden in een kolom, tekst boven de lijnen, figuren naast elkaar op gelijke hoogte, voorbeelden op volgorde (D-095)

## "% in armoede" en Gini in de wereld — klaar

- [x] "Armoederisico" heet "% in armoede"
- [x] Bij de Gini de plek van Nederland in de wereld (Wereldbank, 155 landen), verankerd aan het cijfer van de Wereldbank (D-097)

## Onder de armoedegrens (model 0.8.0) — klaar

- [x] Armoede volgens CBS, Nibud en SCP in plaats van het armoederisico (60% van de mediaan) (D-098)
- [x] Grensbedragen per huishoudtype (CBS, bijlage A), geïndexeerd met de alternatieve cpi van het CPB; vergelijking met de CPB-raming in het kalibratierapport
- [ ] Werkelijke woonlasten van eigenaren (onderhoud, opstalverzekering, OZB, erfpacht): nu het normbedrag. TODO: bron nodig voor gemiddelde exploitatielasten.

## Inleggen voor je pensioen (model 0.9.0)

- [x] Op Jouw situatie: wat je terugkrijgt als je inlegt op een pensioenrekening (lijfrentepremieaftrek), met de toeslagen, de netto kosten en de jaarruimte voor wie geen pensioen opbouwt via het werk (D-099)
- [ ] Jaarruimte voor wie wel pensioen opbouwt via het werk (factor A of de pensioenpremie): nu alleen een verwijzing naar het hulpmiddel van de Belastingdienst
- [ ] AOW-franchise 2027 voor de jaarruimte: TODO: bron nodig (nu die van 2026)

## Lab: basisinkomen uitgelegd (model 0.10.0)

- [x] Negatieve belasting uit het lab en de engine; oude links openen zonder die instelling (D-100)
- [x] (i) met uitleg bij "AOW houdt het netto bedrag", "Bijstand houdt het netto bedrag", het basisinkomen en de posten "Basisinkomen" en "Uitkeringen en AOW" (D-100)
- [x] Kosten van het basisinkomen nagerekend; correctie: bij de bijstand telt ook het basisinkomen van een partner zonder bijstand (D-100)
- [ ] Bewoners van instellingen zitten niet in de nagebootste bevolking: het basisinkomen voor hen en hun AOW ontbreken

## Jouw situatie: aansluiting op het bedrag bovenaan

- [x] Vinkje "Ik trek de hypotheekrente af van de belasting"; uit = alleen het eigenwoningforfait (D-101)
- [x] Vakjes "Terug van/Bijbetalen aan de Belastingdienst" en "Toeslagen en kinderbijslag"; samen met de loonstroken het bedrag bovenaan (D-101)
- [x] Rekenhulp voor de eigen pensioenpremie, vooraf ingevuld met je loon en de ABP-regeling (D-102)
- [x] Rekenhulp vervangen door opzoeken (D-104): 9 regelingen 2026 om op te zoeken (ABP, PFZW cao VVT en kinderopvang, Pensioenfonds Vervoer goederen, bus en taxi, bpfBOUW Bouw & Infra en Afbouw, BPL), met deeltijd; "weet ik niet" = gemiddelde bij je loon uit de nagebootste bevolking (CBS)
- [x] Meer regelingen (D-105): PMT en Detailhandel (maximum werknemersdeel), StiPP (per uur), BPF Schilders, Architectenbureaus, en één regel voor verzekeraars en algemene pensioenfondsen (werkgever bepaalt)
- [x] De premie rekent mee als je het loon verandert, met de gekozen regeling of het gemiddelde; zelf een bedrag invullen haalt de koppeling weg (D-106)
- [x] Grootste fondsen erbij (D-108): Horeca en contractcatering, PFZW ziekenhuizen, ggz en sociaal werk, PME, Pensioen Schoonmaak (per uur), PGB grafimedia, UWV (franchise 2026 berekend volgens de cao-regel)
- [ ] Nog meer regelingen. Kandidaten: Levensmiddelen (BPFL) en Gehandicaptenzorg (sites weigeren automatische verzoeken), Jeugdzorg (verdeling 2026 niet gevonden), andere PGB-sectoren, Flexsecurity, Werk en (re)Integratie, Bakkers, Vlees, MITT, Ahold, Oak; UWV-franchise vervangen als het fonds die publiceert
- [ ] `data/pensioenregelingen/2027.yaml` als de site overgaat op 2027 (`JAAR` in `site/src/lib/data.ts`); de ABP-premie 2027 staat al in `data/parameters/2027.yaml` (D-107). Zonder bestand toont de site alleen het gemiddelde

## Belastingplan 2027 en box 3 in 2029 (D-109)

- [x] Regels van 2026 en 2027 naast elkaar op de pagina Belastingplan 2027
- [x] Achtergrond (uitleg en noot) ingeklapt onderaan; toelichting bij de vergelijking achter "Hoe is dit gerekend?"
- [x] Box 3 in 2029 een eigen tabblad naast het Scenariolab, met spaargeld en beleggingen om direct in te vullen

## Nieuw uiterlijk zonder "AI-look"

- [x] Werkwijze en regels in `docs/ONTWERP.md`; agents `ontwerper` en `ontwerpcriticus` in `.claude/agents/`; schermafdrukscript `ontwerp/schermafdruk.mjs`
- [x] Ronde 2026-12: vier richtingen (formulier, krant, modernisme, kasboek) in `ontwerp/richtingen/`, met kritiek verwerkt
- [x] De eigenaar koos geen van de vier richtingen, maar "Lichtblauw lint": een lichtblauwe kopbalk, kaarten met een rand en alles in Inter (D-111)
- [x] Uitkomst op "Jouw situatie" als rekensom (bruto − belasting = wat je overhoudt), per maand of per jaar, met wat elke maand en wat één keer per jaar binnenkomt (D-113)

## Fase 47: test met echte partijen (Tweede Kamer 2025) — bezig

- [x] BBB, CDA, ChristenUnie, D66, GroenLinks-PvdA, NSC en VVD volgens Keuzes in Kaart 2027-2030, als concept (D-115)
- [x] SGP, Volt en JA21, met zes nieuwe onderdelen in de engine: kinderbijdrage, draagkrachtkorting, splitsing, schijven per rol, huishoudtoelage en een los belast eigenwoningforfait (D-115)
- [x] Verschil met het CPB bij JA21 uitgezocht (D-117)
- [x] Advies bij JA21 uitgevoerd: box 3, kinderopvangtoeslag, zekerheid van de huishoudtoelage, uitleg (D-117)
- [x] Alle tien partijen gepubliceerd na controle door een AI-agent; JA21 met een noot over het verschil met het CPB (D-117)
- [x] Open vragen uit de controle van PR #76 (D-115, "Open vragen"): alle zeven besloten en uitgewerkt (D-118)
- [x] Vier-ogen-principe: controle door een onafhankelijke AI-agent (D-116)

## Fasen 51–53: partijen vergelijken zoals in het Scenariolab

Plan van de eigenaar (31 december 2026), alle aanbevolen keuzes: zowel de verkiezingenpagina als het Scenariolab; een overzicht van alle partijen plus twee partijen naast elkaar; in het lab standaard tegen het basispad, met een knop voor 2026; het saldo tonen met uitleg.

- [x] Fase 51: een andere zorgpremie door beleid telt mee in de bevolkingscijfers (D-119)
- [x] Fase 52: verkiezingenpagina met een overzicht van alle partijen en de blokken van het Scenariolab voor twee partijen naast elkaar (D-120)
- [x] Fase 53: partijen in het Scenariolab onder "Begin bij een voorstel", tegen het basispad of 2026 (D-121)

## Fase 54: Franse versie — klaar voor de eigenaar

- [x] `packages/kern`: gedeelde code zonder landregels; de Nederlandse cijfers zijn niet veranderd
- [x] `packages/engine-fr`: regels van 2027 (vasteland, werknemers en gepensioneerden), vergeleken met OpenFisca
- [x] `site-fr`: Ma situation, Simulateur PER, Labo, Présidentielle 2027, Méthode en À propos, met FR/EN rechtsboven
- [x] Verkiezingsmodule met verzonnen kandidaten; zeven echte kandidaten als concept, niet op de site
- [x] Controle door aparte AI-agents: rekenwerk, en taal en neutraliteit (D-122)
- [x] Controle van de bronnen door een aparte AI-agent (D-122)
- [x] Landkeuze onderaan beide sites; de Franse versie is bereikbaar (D-123)
- [x] Naam: OpenTaxLab (D-124)
- [x] Adres: GitHub Pages, geen eigen domein; vindbaar voor zoekmachines (D-125)
- [ ] Merkenregister nakijken op OpenTaxLab (eigenaar)
- [ ] Definitief decreet met de verkiezingsdata (nu 11 en 25 april, aangekondigd)
- [ ] Kandidaten bijwerken en publiceren na de officiële lijst (rond 9 maart), elk met drie controles en akkoord van de eigenaar
- [ ] Januari: bedragen met statut `secondaire` of `calcule` in `data/fr/parameters/2027.yaml` vervangen door de officiële bron
- [ ] TODO: bron nodig: `revenu_minimum_deux_revenus` (6.405,60; de CAF noemt 6.306 voor 2026), ASF 42,2%, grenzen van de bonificatie, en premies en CSG op loon bij de Urssaf
- [ ] ARS: aanpassen zodra het decreet over het "recentrage" er is; gezinsbijslagen: definitieve tekst van de bevriezing lezen
- [ ] CSG op pensioen: de Assurance retraite laat het verlaagde tarief lopen tot en met € 17.211, wij tot die grens (€ 1 verschil)
- [ ] Kandidaten: officiële bron voor de 6,2% van Lisnard, de schijven van Mélenchon (simulator van LFI), het contre-budget 2027 van het RN
- [ ] Bestand voor 2028: `abattements.pensions.test_non_imposables` weghalen; de uitzondering geldt één jaar
- [ ] April: gezinsbijslagen per 1 april 2027
- [ ] Bij elke kandidaat een bron onder `non_calcule` (verplicht bij publicatie), en bij Le Pen het nieuwste document (contre-budget 2027)
- [ ] Later: ambtenaren, zelfstandigen, APL, populatiemodel, juridische controle van reclame

## Open vragen voor de eigenaar

- Uit de expertreview (D-089): standaard niet onthouden op het apparaat (nu aan, D-077)? Meer voorbeelden van de andere kant bij de voorstellen, of de keuze van de voorstellen uitleggen? Een manier om fouten te melden zonder GitHub-account (e-mail of formulier)? ("Weet ik niet" bij de pensioenpremie is opgelost: D-104.)

- Advertenties: de eigenaar wil die misschien later. Eerst beslissen hoe, zonder tracking en zonder de neutraliteit te schaden (D-049).
- Tekst van de pagina Over: wie zit erachter? Nu staat er alleen dat het project open en neutraal is.

## TODO: bron nodig

`npm run valideer` toont de actuele lijst, en ook de ramingen die nog vervangen moeten worden. Op dit moment alleen in `data/parameters/2027.yaml` (voorlopig, D-061 en D-065).
