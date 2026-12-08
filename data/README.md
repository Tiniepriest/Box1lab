# data/

Alle cijfers van het model staan hier, los van de code. Je hoeft niet te kunnen programmeren om ze bij te werken.

| Map                                       | Inhoud                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `parameters/<jaar>.yaml`                  | Alle bedragen, grenzen en percentages van één jaar. Elke waarde heeft een `bron`.                  |
| `kalibratie/<jaar>.yaml`                  | Doelen voor de kalibratie (begroting, CBS) met bronnen.                                            |
| `populatie/<jaar>.json`                   | De synthetische populatie. **Gegenereerd** door `npm run kalibreer`, niet met de hand bewerken.    |
| `presets/*.yaml`                          | Bekende voorstellen ("flat tax", "zonder huurtoeslag") als wijziging op de parameters.             |
| `verkiezingen/<verkiezing>/<partij>.yaml` | Partijplannen als wijziging op het basispad.                                                       |
| `pensioenregelingen/<jaar>.yaml`          | Pensioenregelingen om de eigen pensioenpremie op te zoeken (werknemersdeel, franchise, maximum).   |
| `vooruitblik/box3-<jaar>.yaml`            | Regels voor box 3 op basis van werkelijk rendement, voor het rekenvoorbeeld bij het Belastingplan. |
| `vergelijking/gini-landen.yaml`           | Gini-index per land van de Wereldbank. **Gegenereerd** door `npm run gini:landen`.                 |

CI controleert al deze bestanden. Een tikfout of een onbekende parameter laat de build falen met een leesbare melding.
