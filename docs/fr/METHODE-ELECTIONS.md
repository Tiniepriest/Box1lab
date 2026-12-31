# Werkwijze Franse presidentsverkiezing

Geldt voor `data/fr/elections/`. Zie D-119 voor de besluiten.

## Vergelijking

- **Beginpunt:** de regels van 2027 zoals ze in de wet staan. Niet 2026.
- **Daarnaast:** dezelfde regels met de maatregelen van één kandidaat. Zelfde huishouden, zelfde brutoloon.
- Een maatregel telt voor een heel jaar, ook als hij later ingaat. De ingangsdatum staat erbij.
- We rekenen geen gedrag, geen kosten voor de staat en geen effect op werkgevers.

## Een maatregel invoeren

1. Alleen uit een eigen document van de kandidaat of partij: programma, eigen site, eigen amendement, of een toespraak met datum. Een krant alleen is hoogstens `certitude: basse`.
2. Zonder bedrag of percentage rekenen we niet. De maatregel komt dan bij `non_calcule`.
3. Een eigen keuze (bijvoorbeeld "ongeveer 10%") staat in `explication`, in het Frans en Engels.
4. Elke kandidaat krijgt dezelfde soort uitleg. Geen oordeel, geen rangorde, volgorde op achternaam.

## Publiceren

Een kandidaat komt pas op de site met `statut: publie`. Dat lukt alleen als:

- de kandidaat op de officiële lijst staat (`statut_candidat: officiel`);
- drie aparte AI-agents akkoord zijn: `source`, `calcul` en `langue`, elk met een schone start en zonder de conclusies van de maker;
- de eigenaar akkoord gaf (`accord_proprietaire`).

De site meldt dat er geen menselijke controle is. Een fout corrigeren we meteen, met een regel in de changelog.

## Reclame

Geen reclame en geen betaalde links op de verkiezingspagina's, en geen betaalde promotie van de vergelijking tot na de tweede ronde.
