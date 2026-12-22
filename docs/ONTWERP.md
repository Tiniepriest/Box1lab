# Ontwerp: hoe we de "AI-look" voorkomen

Gebruikt door de agents `ontwerper` en `ontwerpcriticus` (`.claude/agents/`). Ook bedoeld voor iedereen die de stijl van
de site aanpast.

## Waarom dit nodig is

Een taalmodel kiest bij elke ontwerpkeuze het gemiddelde van wat het gezien heeft. Daardoor lijken sites die "even" met
AI gemaakt zijn op elkaar. De stijl "Papier" (D-069) is daar een voorbeeld van: crème achtergrond, donkerblauw accent,
schreefkoppen met Inter, tegels met een zachte schaduw en genummerde rondjes. Elke keuze is verdedigbaar, samen zijn ze
de standaard. Zie `ontwerp/voor/` voor schermafdrukken.

Een lijst met verboden dingen alleen helpt maar een beetje: het model pakt dan het op één na gemiddeldste. Wat wél helpt:
**begin bij iets echts buiten het web**, en laat elke keuze daaruit volgen.

## De methode: vier ingrediënten per richting

1. **Een voorwerp uit de echte wereld.** Geen "moderne website", maar iets dat bestaat en bij belasting en geld past:
   een aangifteformulier of loonstrook (vakjes, codes, kolommen), de grafiekenpagina van een krant, Nederlandse
   modernistische vormgeving (bewegwijzering, dienstregelingen, Total Design), een kasboek of grafiekpapier, een
   bankafschrift, een rekenliniaal, een spoorboekje. Noem het voorwerp, en kijk hoe het werkt: welke letters, welke
   lijnen, welke kleuren, hoe bedragen eruitzien.
2. **Eén kenmerk dat je meteen herkent**, afgeleid van dat voorwerp en gemaakt voor deze inhoud. Bijvoorbeeld: bedragen
   in formuliervakjes met een regelnummer ervoor; de uitkomst als kop van een krantenpagina; een waterval als
   dienstregeling. Dit kenmerk komt op elke pagina terug. Zonder dit kenmerk is het een sjabloon.
3. **Letters en kleur uit het voorwerp.** Hooguit twee letterfamilies, open licentie (Google Fonts, dus ook via
   Fontsource te gebruiken). Een kleur heeft een reden ("formulierrood", "drukinkt"), geen "mooi blauw".
4. **Een opbouw die niet uit tegels bestaat.** Lijnen, kolommen, vakken, marges, of grote vlakken kleur. Witruimte met
   een bedoeling.

Schrijf bij elke keuze in één zin waarom die bij Box1lab past en niet bij een willekeurige app. Kan die zin ook over een
willekeurige app gaan, kies dan iets anders.

## Verboden standaardkeuzes

Gebruik je er toch een, verantwoord het dan apart. "Het ziet er rustig uit" is geen verantwoording.

- **Letters:** Inter, Inter Tight, Space Grotesk, Bricolage Grotesque, Fraunces, Playfair Display, DM Sans, Poppins,
  Manrope, Plus Jakarta Sans. Ook niet: een schreefletter voor de koppen met Inter of een andere neutrale schreefloze
  letter voor de tekst (dat is de huidige stijl).
- **Kleur:** crème of beige achtergrond met donkerblauw, roestbruin of terracotta; paarse of blauwe kleurverlopen;
  donkerblauw of zwart met amber of neon; lichtgrijsblauw als "veilige" achtergrond; een gekleurd woord in de kop.
- **Vormen:** een raster van tegels of kaarten met zachte schaduw en afgeronde hoeken; een gekleurde streep aan de
  zijkant van een kaart; glas- of blureffecten; pillen of badges als versiering.
- **Patronen:** genummerde rondjes of 01/02/03 als stappen; kleine kopjes in hoofdletters met veel spatiëring of in een
  monospace-letter; een grote kop met een grijze inleiding en één knop eronder als heldensectie; drie kolommen met
  "voordelen"; emoji of losse lijnicoontjes als versiering; slogans.
- **Teksten:** marketingtaal ("ontdek", "krachtig", "naadloos"). De site praat B1 en zakelijk.

### Geleerd in ronde 2026-12

De criticus vond in alle vier de richtingen dezelfde nieuwe standaarden. Ze horen nu ook op de lijst:

- **Archivo**, smal en zwaar voor koppen: drie van de vier richtingen kozen hem. Hooguit één richting per ronde mag
  hem gebruiken.
- **Een handschriftletter** (Kalam en dergelijke) als "persoonlijk" accent.
- **Het blok met kerncijfers**: drie grote getallen naast of onder elkaar met een klein label erboven. Maak er een
  tabel, staat of optelling van die past bij het voorwerp.
- **Vierkante keuzerondjes**: een keuze met één antwoord moet er ook zo uitzien. Een vierkant vakje betekent "meer
  mogelijk".
- **Uitkomst die eruitziet als invoer**: een berekend bedrag in hetzelfde omrande vak als een invulveld.
- **De datum van vandaag** als krantendatum: wekt de indruk van nieuws terwijl de inhoud niet dagelijks verandert.
- **Een paarse of magenta steunkleur**: let op de kleuren van politieke partijen (Volt, 50PLUS); de site moet neutraal
  blijven.

## Wat vastligt (niet te kiezen)

- **Neutraal.** Geen partijkleuren. Geen huisstijl van de overheid of de Belastingdienst nadoen: geen Rijkslint of
  -logo, niet hun letter, geen nagemaakt formulier. Een formulier als inspiratie mag. Kleuren in de richting van de
  Belastingdienst mogen sinds D-111 (keuze van de eigenaar), maar niet hun exacte kleuren: de huidige stijl gebruikt
  eigen blauwtinten (`#d7e7f6`, `#0f4c81`).
- **Betekeniskleuren.** Groen = erop vooruit, rood = erop achteruit (D-069). Rood donkerder dan groen, beide ook bij
  rood-groenblindheid te onderscheiden. Tekst in die kleuren voldoet aan WCAG AA.
- **Toegankelijk.** Contrast WCAG AA, invoervelden met een rand van minstens 3:1, zichtbare focus, klikdoelen van 44 px
  op de telefoon, invoer 16 px.
- **Licht en donker.** Beide moeten goed werken; donker is hetzelfde idee 's avonds, geen omkering.
- **Telefoon eerst.** 390 px breed zonder horizontaal scrollen. De meeste bezoekers vullen het formulier op de
  telefoon in.
- **Echte inhoud.** Teksten en bedragen uit `ontwerp/inhoud/`, geen vultekst. Een rekentool met een lang formulier
  moet er ook met dat lange formulier goed uitzien.
- **Taal.** Nederlands, B1.

## Hoe een ronde werkt

1. De ontwerper maakt per richting één HTML-bestand in `ontwerp/richtingen/<jjjj-mm>-<naam>/index.html` met twee
   pagina's: de homepage en "Jouw situatie" (formulier + uitkomst). Bovenaan in de `<style>` staan de vier
   ingrediënten.
2. Schermafdrukken op 1280 en 390 px, licht en donker.
3. De criticus bekijkt de schermafdrukken naast `ontwerp/voor/` en de lijst hierboven, en geeft per richting de drie
   belangrijkste verbeterpunten.
4. De ontwerper verwerkt die punten. Daarna kiest de eigenaar; mengen mag ("de letters van A met de kleuren van C").
5. De gekozen richting wordt een besluit in `DECISIONS.md` en gaat via `site/src/styles/tokens.css` en de componenten
   naar de site, in een eigen PR.
