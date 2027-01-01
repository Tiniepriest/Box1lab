# Methodiek verkiezingsmodule

Hoe we verkiezingsprogramma's vertalen naar het model. Deze regels gelden voor **elke partij op dezelfde manier**. Wijk je ervan af, leg dat dan vast in `docs/DECISIONS.md` en pas het toe op alle partijen.

> Echte partijen komen er pas in na akkoord van de eigenaar (HANDOFF §10). De Tweede Kamerverkiezing 2025 is de eerste met echte partijen (D-115); sinds 31 december 2026 gepubliceerd (D-117).

## Bestanden

```
data/verkiezingen/<verkiezing>/verkiezing.yaml   naam, datum, basispad
data/verkiezingen/<verkiezing>/<partij>.yaml     één bestand per partij
```

De nieuwste echte (niet fictieve) verkiezing krijgt een eigen tabblad in het hoofdmenu. Geef daarvoor in `verkiezing.yaml` een korte naam op met `menu` (hoogstens 24 tekens), anders staat `naam` in het menu.

Het schema staat in `packages/engine/src/verkiezing.ts`. `npm run valideer` (in CI) controleert elk bestand: bestaan alle parameters, heeft elke maatregel een bron met paginanummer, klopt het vier-ogen-principe, en levert het programma een geldige parameterset op.

## Basispad

Het vergelijkingspunt is het **vastgestelde beleid voor het eerste kabinetsjaar** volgens de CPB-raming voor de verkiezingen (HANDOFF §4.3). Zolang dat parameterbestand er niet is, gebruiken we het huidige jaar, en de site zegt dat er duidelijk bij (`basispad.toelichting`).

Lag er voor de verkiezing al beleid vast voor de kabinetsperiode, zet dat dan in `basispad.wijzigingen`, met een bron. Zo krijgt geen partij de rekening of de winst van beleid dat er toch al kwam (D-115).

## Vertaalregels

1. **Bedrag of percentage genoemd** → modelleren zoals genoemd. Zekerheid `hoog`.
2. **Richting zonder bedrag** ("de huurtoeslag gaat flink omhoog") → **niet modelleren**; zet de maatregel onder `niet_gemodelleerd`. Uitzondering: het CPB noemt in Keuzes in Kaart een bedrag; dan dat bedrag gebruiken, met het CPB als bron.
3. **Bedrag genoemd, uitwerking onduidelijk** (bijvoorbeeld "heffingskorting + € 300" zonder te zeggen hoe de afbouw verandert) → de eenvoudigste lezing die het genoemde bedrag oplevert. Zekerheid `middel`, met een `toelichting` die de keuze uitlegt.
4. **Maatregel buiten het model** (btw, eigen risico, box 3, huurprijzen, werkgeverslasten) → onder `niet_gemodelleerd`, met een korte reden.
5. **Gefaseerde invoering** → het bedrag dat in het eerste kabinetsjaar geldt.
6. **Tegenfinanciering zonder concrete maatregel** ("we halen het geld op bij grote bedrijven") → niet modelleren.
7. **CPB en programma verschillen** → het CPB is leidend, met het CPB als bron.

Zekerheid `middel` of `laag` vereist altijd een `toelichting`; de build faalt anders.

## Routes naar een akkoord

Dezelfde module werkt voor onderhandelingen, zoals over een belastingplan. Zet in `verkiezing.yaml` `soort: akkoord`, de datum van de stemming, een korte `uitleg`, en als basispad het voorstel waarover onderhandeld wordt (dat mag een ander parameterjaar zijn dan de site). Elke route is een bestand zoals een partij. Noemen de partijen geen bedragen, dan geldt regel 2 hierboven, tenzij de eigenaar anders besluit; leg dat dan vast in `docs/DECISIONS.md` en behandel alle routes op dezelfde manier. Voorbeeld: `data/verkiezingen/belastingplan-2027/` (D-063). Is er een nagebootste bevolking voor het jaar van het basispad, dan rekent de verkiezing daarmee, ook als de site al een jaar verder is; anders met die van de site (D-125). Is het aangenomen plan van het jaar van de site, dan toont de pagina wat er veranderde ten opzichte van vorig jaar.

Is het plan aangenomen, zet dan in `verkiezing.yaml` `aangenomen: true` en `datum` op de stemming, werk het parameterbestand van het basispad bij naar wat is aangenomen, en verwijder de routes: die waren wijzigingen op het oude voorstel. De pagina laat dan alleen zien wat het aangenomen plan met jou doet en waar het verschil vandaan komt (D-083).

## Vier-ogen-principe

- Iedereen mag een partij toevoegen met `status: concept`.
- Een tweede persoon controleert elke maatregel tegen de bron en zet `status: gecontroleerd`.
- Na akkoord van de eigenaar: `status: gepubliceerd` en `gecontroleerd_door: <naam of initialen>`. De build weigert `gepubliceerd` zonder controleur.
- Een onafhankelijke AI-agent telt als controleur (D-116): `gecontroleerd_door: een onafhankelijke AI-agent`. Dat is een aparte sessie die alleen leest en rekent.
- Alleen de eigenaar kan het vier-ogen-principe voor een verkiezing of akkoord uitzetten (`vierOgen: false`); de pagina meldt dan "Niet onafhankelijk gecontroleerd".
- De site toont alleen gepubliceerde partijen. Een previewbuild met concepten maak je met `PUBLIC_VERKIEZINGEN_PREVIEW=1 npm run build`.

## Een partij toevoegen

1. Kopieer een bestaand partijbestand en geef het de naam `<partij-id>.yaml`.
2. Vul `programma` in (titel, link, datum geraadpleegd) en eventueel `bronnen` (bijvoorbeeld de CPB-doorrekening).
3. Voeg per maatregel toe: wat het is, welke parameter, de wijziging (`plus`, `factor` of `zet`), de bron met paginanummer en zo mogelijk een citaat, en de zekerheid. Raakt één belofte meerdere parameters (bijvoorbeeld beide knikken van een heffingskorting), gebruik dan een lijst `wijzigingen` met per regel een `parameter` en `wijziging`; de site toont het dan als één maatregel.
4. Zet niet-modelleerbare punten onder `niet_gemodelleerd`.
5. `npm run valideer`, pull request, controle door een tweede persoon.

Welke parameters er zijn, zie je in `data/parameters/<jaar>.yaml`. Ontbreekt er een (bijvoorbeeld voor een nieuwe regeling)? Zie `docs/NIEUWE-REGELING.md`.

### Regelingen die alleen in scenario's bestaan

Voor de verkiezing van 2025 kwamen er regelingen bij die de huidige wet niet kent (D-115). Ze staan in elk parameterbestand zo dat ze niets doen: op 0, leeg, `null`, `false`, `uit`, 99 of 100. Een partij zet ze aan met `zet`.

| Parameter                             | Wat                                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `verzilverbareKorting`                | Vast bedrag per huishouden, volwassene en kind, ook als je weinig belasting betaalt                      |
| `werknemersaftrek`                    | Aftrek voor werknemers vanaf een bepaald loon                                                            |
| `kinderbijdrage`                      | Per kind een vast en een variabel deel; afbouw per kind, vermogenstoets, factor voor alleenstaande ouder |
| `draagkrachtkorting`                  | Korting per huishouden met afbouw tussen twee inkomens; niet uitbetaald                                  |
| `huishoudtoelage`                     | Bedrag per persoon naar leeftijd en gezinsvorm, afbouw op het netto-inkomen                              |
| `box1.splitsing`                      | `partners` of `partnersMetKinderen`: partners verdelen hun belastbaar inkomen gelijk                     |
| `box1.schijvenPerRol`                 | Eigen schijven voor alleenstaande, meestverdiener en minstverdiener                                      |
| `eigenWoning.forfait.losTarief`       | Het forfait apart belasten tegen een eigen tarief, buiten box 1                                          |
| `uitkeringen.niveau`                  | AOW, bijstand of werknemersverzekeringen een percentage hoger of lager                                   |
| `kindgebondenBudget.volgendeKinderen` | Een ander bedrag vanaf het zoveelste kind (`vanafKind` 99 = nooit)                                       |
| `kindgebondenBudget.ouderkopPerKind`  | De verhoging voor alleenstaande ouders per kind in plaats van per gezin                                  |
| `kinderbijslag.maxKinderen`           | Kinderbijslag voor hoogstens zoveel kinderen (99 = geen grens)                                           |

Bij partijen die de premies afschaffen en nieuwe schijven invoeren, staan de premies in het bestand vóór de schijven. Het effect per maatregel wordt stapelend berekend; met de schijven eerst zou er een tussenstap zijn met de oude premies en de nieuwe schijven. Een tarief in box 1 is nooit lager dan 0.

Zulke bedragen gaan in het model van de belasting af, ook als het een uitkering is (zoals de kinderbijdrage). Het besteedbaar inkomen klopt daardoor vanzelf; het saldo voor de overheid ook.

## Weergave (HANDOFF §4.1)

- Standaard alfabetisch, met een knop om op uitkomst te sorteren.
- Winst groen, verlies rood (D-069); geen partijkleuren of logo's.
- Per partij: de maatregelen met hun effect op jouw huishouden, de bronnen, de zekerheid, wat niet is meegenomen, en het macrobeeld (saldo, armoede, Gini, effect per inkomensgroep).
- Een duidelijke disclaimer: vereenvoudigde doorrekening, geen stemadvies, het CPB is leidend.
