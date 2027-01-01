/*
 * Maakt schermafdrukken van alle pagina's (375 px en 1280 px breed, licht en donker), meldt fouten in de console
 * en doet een paar controles in de browser (preset kiezen, budgetneutraal maken, calculator).
 * Gebruikt de lokaal geïnstalleerde Chrome via playwright-core; er wordt geen browser gedownload.
 *
 * Gebruik: npm run build && npm run schermafdrukken [-- uitvoermap]
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const uit = process.argv[2] ?? "schermafdrukken";
mkdirSync(uit, { recursive: true });
const BASIS = "http://localhost:4321/Box1lab";
const PAGINAS = [
  "",
  "jouw-situatie",
  "lab",
  "voorstellen",
  "voorstellen/vlaktaks-35",
  "uitleg",
  "uitleg/armoedeval",
  "uitleg/toeslagen",
  "uitleg/hypotheekrenteaftrek",
  "uitleg/inkomensgroepen",
  "uitleg/marginale-druk",
  "verkiezingen/voorbeeld",
  "verkiezingen/tweede-kamer-2025",
  "verkiezingen/belastingplan-2027",
  "box3-2029",
  "methodiek",
  "over",
  "wijzigingen",
];

const server = spawn("npm", ["run", "preview", "-w", "site", "--", "--port", "4321"], { shell: true });
// Wacht tot de server antwoordt.
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`${BASIS}/`)).ok) break;
  } catch {
    /* nog niet klaar */
  }
  if (i > 60) throw new Error("preview-server start niet");
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({ channel: "chrome" });
let fouten = 0;
// Wat je invult, blijft in je browser: geen enkele pagina mag iets bij een andere site ophalen of erheen sturen.
const extern = new Set<string>();
try {
  for (const schema of ["light", "dark"] as const) {
    for (const breedte of [375, 1280]) {
      const context = await browser.newContext({
        viewport: { width: breedte, height: 900 },
        colorScheme: schema,
      });
      const pagina = await context.newPage();
      pagina.on("request", (v) => {
        const url = v.url();
        if (!url.startsWith("http://localhost:4321/") && !url.startsWith("data:")) extern.add(url);
      });
      pagina.on("console", (m) => {
        if (m.type() === "error") {
          fouten++;
          console.error(`  console-fout (${breedte}px ${schema}): ${m.text()}`);
        }
      });
      pagina.on("pageerror", (e) => {
        fouten++;
        console.error(`  paginafout (${breedte}px ${schema}): ${e.message}`);
      });
      for (const p of PAGINAS) {
        await pagina.goto(`${BASIS}/${p}`, { waitUntil: "networkidle" });
        await pagina.waitForTimeout(800);
        const scroll = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (scroll > 0) console.warn(`  horizontaal scrollen op /${p} (${breedte}px): ${scroll}px te breed`);
        const naam = `${(p || "home").replaceAll("/", "_")}-${breedte}-${schema}.png`;
        await pagina.screenshot({ path: join(uit, naam), fullPage: true });
        // Losse grafieken op ware grootte, om tekst en labels te kunnen beoordelen.
        if (breedte === 375 && schema === "light") {
          const figuren = await pagina.locator("figure").all();
          for (const [i, f] of figuren.entries()) {
            await f.screenshot({
              path: join(uit, `${(p || "home").replaceAll("/", "_")}-figuur${i + 1}.png`),
            });
          }
        }
      }
      await context.close();
    }
  }
  // Controles in de browser: werkt het rekenen echt?
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  const controleer = (ok: boolean, wat: string) => {
    if (!ok) fouten++;
    console.log(`  ${ok ? "ok  " : "FOUT"} ${wat}`);
  };
  controleer(
    extern.size === 0,
    `privacy: geen verzoeken naar andere sites${extern.size ? ` (${[...extern].slice(0, 3).join(", ")})` : ""}`,
  );
  await pg.goto(`${BASIS}/`);
  controleer(
    (await pg.locator(".landen a", { hasText: "France" }).getAttribute("href")) ===
      "https://tiniepriest.github.io/opentaxlab/",
    "landkeuze: onderaan staat de link naar OpenTaxLab",
  );
  {
    // OpenTaxLab laadt dit bestand (D-126): adres en klassen mogen niet zomaar verdwijnen.
    const r = await pg.request.get(`${BASIS}/stijl.css`);
    const css = await r.text();
    const weg = [
      ".site-header",
      ".tabbladen",
      ".bij",
      ".thema",
      ".site-footer",
      ".landen",
      ".kaart",
      ".kerngetal",
    ]
      .concat([".notitie", ".waarschuwing", ".visueel-verborgen", "table.data", "--accent", "--lint"])
      .filter((x) => !css.includes(x));
    controleer(r.ok() && weg.length === 0, `gedeelde stijl: stijl.css is compleet ${weg.join(", ")}`);
  }
  {
    // Licht of donker: de knop wisselt, en de keuze blijft na herladen (in een eigen context, zodat de
    // andere controles de kleur van het apparaat houden).
    const tc = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    const tp = await tc.newPage();
    await tp.goto(`${BASIS}/`, { waitUntil: "networkidle" });
    const knop = tp.getByRole("button", { name: "Donkere weergave" });
    const voor = await knop.getAttribute("aria-pressed");
    await knop.click();
    const na = await knop.getAttribute("aria-pressed");
    const achtergrond = await tp.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await tp.reload({ waitUntil: "networkidle" });
    const thema = await tp.evaluate(() => document.documentElement.dataset.theme);
    controleer(
      voor === "false" && na === "true" && achtergrond === "rgb(14, 21, 31)" && thema === "dark",
      `licht/donker: knop wisselt en de keuze blijft (${voor} → ${na}, ${achtergrond}, na herladen ${thema})`,
    );
    await tc.close();
  }
  const tabblad = pg.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link");
  await pg.goto(`${BASIS}/voorstellen/vlaktaks-35`, { waitUntil: "networkidle" });
  const tabs = await tabblad.allTextContents();
  controleer(
    tabs.length === 5 &&
      /Wat veranderde er in 2027/.test(tabs[1] ?? "") &&
      /Verkiezingen 2025/.test(tabs[2] ?? "") &&
      /Box 3 in 2029/.test(tabs[4] ?? ""),
    `menu: vijf tabbladen (${tabs.map((t) => t.replace(/\s+/g, " ").trim()).join(" | ")})`,
  );
  controleer(
    (await tabblad.filter({ hasText: "Scenariolab" }).getAttribute("aria-current")) === "true" &&
      (await pg
        .getByRole("navigation", { name: "Scenariolab" })
        .getByRole("link", { name: /Kant-en-klare/ })
        .getAttribute("aria-current")) === "true",
    "menu: een voorstel hoort bij het Scenariolab",
  );
  const mobiel = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await mobiel.goto(`${BASIS}/`, { waitUntil: "networkidle" });
  controleer(
    await mobiel.getByRole("link", { name: "Begin met je situatie" }).isVisible(),
    "home: hoofdknop 'Begin met je situatie'",
  );
  await mobiel.locator(".bij-uitklap summary").click();
  controleer(
    await mobiel.locator(".bij-uitklap").getByRole("link", { name: "Methodiek" }).isVisible(),
    "menu: op een telefoon staan Uitleg, Methodiek en Over onder 'Meer'",
  );
  await mobiel.goto(`${BASIS}/jouw-situatie`, { waitUntil: "networkidle" });
  const snelbalk = mobiel.locator(".snelbalk");
  controleer(
    (await snelbalk.isVisible()) &&
      /Voorbeeld: € [\d.]+ per maand over/.test((await snelbalk.textContent()) ?? ""),
    "jouw situatie: op een telefoon staat de uitkomst in een balk onderaan",
  );
  await snelbalk.getByRole("button", { name: /Bekijk/ }).click();
  await mobiel.waitForTimeout(1200);
  controleer((await snelbalk.count()) === 0, "jouw situatie: de balk verdwijnt bij de uitkomst");
  await mobiel.close();
  await pg.goto(`${BASIS}/lab`, { waitUntil: "networkidle" });
  await pg
    .getByRole("button", { name: /Vlaktaks/ })
    .first()
    .click();
  await pg.waitForFunction(() => document.querySelector(".kernzin")?.textContent?.includes("mld"));
  const kern = (await pg.locator(".kernzin").textContent()) ?? "";
  controleer(
    /achteruit/.test(kern) && /mld/.test(kern),
    `lab: preset geeft een uitkomst ("${kern.slice(0, 70)}…")`,
  );
  controleer(pg.url().includes("#"), "lab: scenario staat in de link");
  controleer(
    (await pg.getByText("Welk deel van de belasting betaalt elke inkomensgroep?").isVisible()) &&
      (await pg.locator("svg line.nu").count()) === 10,
    "lab: wie betaalt de belasting, met een streepje voor nu (D-080)",
  );
  const vinkBox1 = pg.getByRole("checkbox", { name: "Box 1" });
  const vinkBox3 = pg.getByRole("checkbox", { name: "Box 3" });
  await vinkBox1.uncheck();
  controleer(
    (await pg
      .getByRole("img", { name: "Aandeel van de belasting in box 3 per inkomensgroep" })
      .isVisible()) && (await vinkBox3.isDisabled()),
    "lab: vinkjes box 1 en box 3; het laatste vinkje kan niet uit",
  );
  await vinkBox1.check();
  await pg.getByRole("checkbox", { name: "Verschil met nu" }).check();
  controleer(
    (await pg.getByText("Hoeveel meer betaalt of minder krijgt elke inkomensgroep?").isVisible()) &&
      (await pg.locator("svg line.nu").count()) === 0,
    "lab: verschil met nu, de huidige situatie is de nullijn, met uitkeringen en toeslagen (D-081, D-082)",
  );
  const vinkOntvangen = pg.getByRole("checkbox", { name: "Uitkeringen en toeslagen" });
  await vinkOntvangen.uncheck();
  controleer(
    await pg.getByText("Hoeveel meer of minder belasting betaalt elke inkomensgroep?").isVisible(),
    "lab: zonder uitkeringen en toeslagen alleen het verschil in belasting",
  );
  await vinkOntvangen.check();
  await vinkBox1.uncheck();
  await vinkBox3.uncheck();
  controleer(
    await vinkOntvangen.isDisabled(),
    "lab: alleen uitkeringen en toeslagen; dat vinkje kan niet uit",
  );
  await pg.getByRole("checkbox", { name: "Verschil met nu" }).uncheck();
  controleer(
    (await vinkBox1.isChecked()) && (await vinkBox3.isChecked()),
    "lab: zonder verschil staan box 1 en box 3 weer aan",
  );
  const meld = pg.locator("main a[data-meldfout]");
  await meld.dispatchEvent("pointerdown");
  const meldPagina = new URL((await meld.getAttribute("href")) ?? "").searchParams.get("pagina") ?? "";
  controleer(meldPagina === pg.url(), "lab: 'Meld een fout' neemt de pagina met scenario mee");
  await pg.getByRole("button", { name: "Via de vrijstelling" }).click();
  await pg.waitForFunction(
    () => /Vrijstelling op|Niet mogelijk|Zelfs zonder/.test(document.body.textContent ?? ""),
    null,
    { timeout: 30000 },
  );
  controleer(
    /Vrijstelling op/.test((await pg.textContent("body")) ?? ""),
    "lab: budgetneutraal via vrijstelling",
  );
  const bekijkPer = pg.getByRole("group", { name: "Groepen" });
  await bekijkPer.getByRole("button", { name: "Inkomensbron" }).click();
  const groepTekst = (await pg.locator(".figuren-naast").first().textContent()) ?? "";
  controleer(
    /AOW'ers/.test(groepTekst) && /Bijstand/.test(groepTekst) && /% van de mensen/.test(groepTekst),
    "lab: effect per inkomensbron, met de omvang van elke groep (D-094)",
  );
  // Tooltip: verschijnt bij de rij en blijft binnen de grafiek (D-096).
  const staafGrafiek = pg.locator(".figuren-naast svg").first();
  const laatsteRij = staafGrafiek.locator(".band").last();
  const rijBox = (await laatsteRij.boundingBox())!;
  await pg.mouse.move(rijBox.x + rijBox.width - 5, rijBox.y + rijBox.height / 2);
  const tipBox = await pg.locator("[role=tooltip]").first().boundingBox();
  const grafiekBox = (await staafGrafiek.boundingBox())!;
  controleer(
    !!tipBox &&
      tipBox.x >= grafiekBox.x - 1 &&
      tipBox.x + tipBox.width <= grafiekBox.x + grafiekBox.width + 1 &&
      (tipBox.y + tipBox.height <= rijBox.y + 1 || tipBox.y >= rijBox.y + rijBox.height - 1),
    "lab: tooltip binnen de grafiek, niet over de eigen rij (D-096)",
  );
  await pg.mouse.move(0, 0);
  await bekijkPer.getByRole("button", { name: "Inkomen", exact: true }).click();
  const lab = (await pg.textContent("body")) ?? "";
  controleer(
    /Bijstand, eenoudergezin/.test(lab) && !/P10 ·/.test(lab) && !/Vergelijk met een voorstel/.test(lab),
    "lab: voorbeeldhuishoudens met een naam, geen P10; geen vergelijk-blok (D-094)",
  );
  // Partijprogramma's in het lab: tegen het basispad, met een knop voor het huidige jaar (fase 53, D-121).
  const geladen: string[] = [];
  const luister = (v: { url(): string }) => {
    if (v.url().includes("populatie")) geladen.push(v.url());
  };
  pg.on("request", luister);
  const keuze = pg.locator(".paneel-inhoud details.partijkeuze").first();
  await keuze.locator("summary").click();
  await keuze.getByRole("button", { name: "D66", exact: true }).click();
  await pg.waitForTimeout(2000);
  const metPad = (await pg.locator(".kernzin").textContent()) ?? "";
  const linkMetPad = await pg.evaluate(() =>
    atob(location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/")).includes('"b":"tweede-kamer-2025"'),
  );
  await pg.getByRole("button", { name: /^Vergelijk met \d{4}$/ }).click();
  await pg.waitForTimeout(2000);
  const metJaar = (await pg.locator(".kernzin").textContent()) ?? "";
  controleer(
    /programma van D66, tegen het basispad/.test(metPad) &&
      linkMetPad &&
      /programma van D66 gaat/.test(metJaar) &&
      (await pg.getByRole("button", { name: "Vergelijk met het basispad" }).isVisible()),
    "lab: partijprogramma tegen het basispad, met een knop voor het huidige jaar (fase 53)",
  );
  pg.off("request", luister);
  controleer(
    geladen.length === 1 && /populatie-2026\.json$/.test(geladen[0]!),
    `lab: een partij uit 2025 laadt de bevolking van 2026 erbij (D-125; ${geladen.map((u) => u.split("/").pop()).join(", ")})`,
  );
  await pg.getByRole("button", { name: "Terug naar huidig" }).click();
  await pg.goto(`${BASIS}/uitleg/armoedeval`, { waitUntil: "networkidle" });
  const mini = pg.locator(".mini input[type=range]").first();
  await mini.scrollIntoViewIfNeeded();
  await pg.waitForTimeout(500);
  const voor = (await pg.locator(".mini p").first().textContent()) ?? "";
  await mini.fill("20000");
  const na = (await pg.locator(".mini p").first().textContent()) ?? "";
  controleer(voor !== na && /houd/.test(na), "uitleg: interactief voorbeeld reageert");
  await pg.goto(`${BASIS}/verkiezingen/voorbeeld`, { waitUntil: "networkidle" });
  const partijen = await pg.locator("details.partij").count();
  const tekst = (await pg.textContent("body")) ?? "";
  controleer(
    partijen === 2 && !tekst.includes("Partij C"),
    `verkiezingen: ${partijen} gepubliceerde partijen, geen concept zichtbaar`,
  );
  // Verkiezingen 2025: alle partijen op een rij en twee naast elkaar, met de blokken van het lab (fase 52).
  await pg.goto(`${BASIS}/verkiezingen/tweede-kamer-2025`, { waitUntil: "networkidle" });
  const aantal = await pg.locator("details.partij").count();
  const opEenRij = await pg.locator("table.op-een-rij tbody tr").count();
  await pg.locator(".vergelijk-keuze select").first().selectOption("basispad");
  const naast = (await pg.textContent("body")) ?? "";
  controleer(
    aantal >= 2 &&
      opEenRij === aantal + 1 &&
      /Twee partijen naast elkaar/.test(naast) &&
      /Wie gaat erop vooruit of achteruit\?/.test(naast) &&
      /Netto inkomen en marginale druk/.test(naast) &&
      /Wat betekent het voor de overheid\?/.test(naast) &&
      !/Jij · /.test(naast),
    "verkiezingen 2025: alle partijen op een rij en twee naast elkaar (fase 52)",
  );
  await pg.goto(`${BASIS}/verkiezingen/belastingplan-2027`, { waitUntil: "networkidle" });
  controleer(
    (await pg.locator("h1").textContent()) === "Wat veranderde er in 2027 voor jou?" &&
      (await pg.getByRole("button", { name: "Deel deze pagina" }).isVisible()),
    "wat veranderde er in 2027: titel zoals mensen zoeken, met deelknop (D-125)",
  );
  const deelplaatje = (await pg.locator('meta[property="og:image"]').getAttribute("content")) ?? "";
  const plaatje = await fetch(deelplaatje.replace(/^https:\/\/[^/]+\/Box1lab/, BASIS));
  controleer(
    /og\/verkiezing-belastingplan-2027\.png$/.test(deelplaatje) &&
      plaatje.ok &&
      plaatje.headers.get("content-type") === "image/png",
    "belastingplan 2027: eigen deelplaatje",
  );
  // Aangenomen (D-083, D-107): geen routes meer, alleen wat het plan met jou doet.
  const routes = await pg.locator("details.partij").count();
  const paginaTekst = (await pg.textContent("body")) ?? "";
  controleer(
    routes === 0 &&
      /Sinds 1 januari 2027 gelden de regels van het Belastingplan 2027, dat de Tweede Kamer aannam en op 15 december 2026 de Eerste Kamer/.test(
        paginaTekst,
      ) &&
      !/Stap 2|Niet onafhankelijk gecontroleerd|Er zijn nog geen routes/.test(paginaTekst),
    `belastingplan 2027: aangenomen plan, ${routes} routes, geen stap 2`,
  );
  // De achtergrond staat onderaan en is dicht (fase 41).
  controleer(
    /Box 3 in 2027\. Er verandert bijna niets/.test(
      (await pg.locator(".achtergrond .noot").textContent()) ?? "",
    ) &&
      !(await pg.locator("details.achtergrond").evaluate((d) => (d as HTMLDetailsElement).open)) &&
      !(await pg.locator(".achtergrond .noot").isVisible()),
    "belastingplan 2027: achtergrond en noot over box 3 onderaan, ingeklapt (D-084, D-109)",
  );
  const regelTabel = (await pg.locator(".regelwijzigingen").textContent()) ?? "";
  controleer(
    /Wat veranderde er in de regels van 2026 naar 2027\?/.test(regelTabel) &&
      /Tarief eerste schijf/.test(regelTabel) &&
      /Heffingsvrij vermogen per persoon/.test(regelTabel) &&
      (await pg.locator(".box3later").count()) === 0,
    "belastingplan 2027: regels 2026 naast 2027; box 3 in 2029 niet meer op deze pagina (D-109)",
  );
  // Kleur = effect op je inkomen, zoals overal: een hoger tarief rood, een hogere schijfgrens groen (D-110).
  const rij = (label: string) =>
    pg.locator(".regelwijzigingen tr", { hasText: label }).first().locator(".straks");
  controleer(
    (await rij("Tarief eerste schijf").getAttribute("class"))?.includes("achteruit") === true &&
      (await rij("Eerste schijf tot").getAttribute("class"))?.includes("vooruit") === true &&
      (await rij("Toptarief vanaf").getAttribute("class"))?.includes("vooruit") === true,
    "belastingplan 2027: hoger tarief rood, hogere schijfgrens groen (D-110)",
  );
  // Box 3 in 2029: een eigen tabblad naast het Scenariolab (fase 41, D-109).
  await pg.goto(`${BASIS}/box3-2029`, { waitUntil: "networkidle" });
  await pg.waitForTimeout(500);
  controleer(
    (await pg.getByRole("link", { name: "Box 3 in 2029" }).first().getAttribute("aria-current")) === "page" &&
      /Wat betekent het voor jou\?/.test((await pg.locator(".box3later").textContent()) ?? "") &&
      /geen spaargeld of beleggingen ingevuld/.test((await pg.locator(".box3later").textContent()) ?? ""),
    "box 3 in 2029: eigen tabblad, zonder vermogen een uitnodiging (D-085, D-109)",
  );
  await pg.getByLabel("Beleggingen in euro").fill("200000");
  await pg.waitForTimeout(300);
  const zonderVerkoop = (await pg.locator(".box3later .later-betalen").textContent()) ?? "";
  await pg.getByLabel("Bedrag dat je verkoopt in euro").fill("10000");
  await pg.waitForTimeout(300);
  const metVerkoop = ((await pg.locator(".box3later .later-betalen").textContent()) ?? "").replace(
    /\s+/g,
    " ",
  );
  controleer(
    /Je verkoopt niets/.test(zonderVerkoop) &&
      /Hierin zit € 476 koerswinst/.test(metVerkoop) &&
      /later betalen, niet minder/.test(metVerkoop),
    "box 3 in 2029: legt uit dat wachten met verkopen later betalen is (D-087)",
  );
  await pg.goto(`${BASIS}/verkiezingen/belastingplan-2027`, { waitUntil: "networkidle" });
  await pg.waitForTimeout(500);
  const plan = (await pg.locator(".jaar").textContent()) ?? "";
  controleer(
    /Wat veranderde er voor jou\?/.test(plan) &&
      /Voorlopig/.test(plan) &&
      /Waar komt het verschil vandaan/.test(plan),
    "wat veranderde er in 2027: 2026 naast 2027 voor jou (voorlopig), per onderdeel",
  );
  const kolom = pg.locator("section.situatie");
  const routeBedragen = async () => [(await pg.locator(".jaar").textContent()) ?? ""];
  controleer(
    /Gerekend met een voorbeeld/.test((await kolom.textContent()) ?? ""),
    "situatiekolom: zonder eigen situatie staat er dat we met een voorbeeld rekenen",
  );
  const voorKolom = (await routeBedragen()).join();
  await kolom.getByRole("button", { name: "Vul je situatie in" }).click();
  await kolom.locator("#bedrag-0").fill("6000");
  await pg.waitForTimeout(300);
  controleer(
    /Gerekend met jouw situatie/.test((await kolom.textContent()) ?? "") &&
      (await routeBedragen()).join() !== voorKolom,
    "situatiekolom: aanpassen rekent meteen mee met het plan",
  );
  await kolom.getByRole("button", { name: "Wis mijn gegevens" }).click();
  await pg.waitForTimeout(300);
  controleer(
    /Gerekend met een voorbeeld/.test((await kolom.textContent()) ?? "") &&
      (await routeBedragen()).join() === voorKolom,
    "situatiekolom: wissen zet het voorbeeld terug",
  );
  const bevolking: string[] = [];
  pg.on("request", (v) => {
    if (v.url().includes("populatie")) bevolking.push(v.url());
  });
  await pg.goto(`${BASIS}/jouw-situatie`, { waitUntil: "networkidle" });
  await pg.waitForFunction(() => /van de mensen heeft minder/.test(document.body.textContent ?? ""), null, {
    timeout: 30000,
  });
  const zin = (await pg.locator(".kernzin").textContent()) ?? "";
  controleer(/^\s*In dit voorbeeld houd je/.test(zin), `calculator: "${zin.trim().slice(0, 60)}…"`);
  const rekensom = async () =>
    ((await pg.locator(".rekensom").textContent()) ?? "").replace(/\s+/g, " ").trim();
  controleer(
    /^Bruto € [\d.]+ ?− Belasting min € [\d.]+ ?= In dit voorbeeld houd je per maand over € [\d.]+$/.test(
      await rekensom(),
    ),
    "calculator: rekensom van bruto naar wat je overhoudt (D-113)",
  );
  await pg.getByRole("button", { name: "Per jaar" }).click();
  controleer(/per jaar over € [\d.]+$/.test(await rekensom()), "calculator: de rekensom kan per jaar");
  await pg.getByRole("button", { name: "Per maand" }).click();
  controleer(
    /modaal inkomen/.test((await pg.locator(".voorbeeld").textContent()) ?? "") &&
      (await pg.locator("#bedrag-0").inputValue()) === "3858",
    "calculator: het voorbeeld is een modaal inkomen, en dat staat erbij",
  );
  const strook = ((await pg.locator(".loonstrook").textContent()) ?? "").replace(/\s+/g, " ");
  controleer(
    /Elke maand op je rekening ?Loon ?bruto € 3\.858 ?€ [\d.]+/.test(strook) &&
      /Eén keer per jaar ?Vakantiegeld ?bruto € [\d.]+ ?€ [\d.]+/.test(strook),
    "calculator: netto maandloon elke maand, vakantiegeld één keer per jaar",
  );
  controleer(bevolking.length === 0, "calculator: plek in de inkomensverdeling zonder de bevolking te laden");
  const volgende = ((await pg.locator(".volgende").textContent()) ?? "").replace(/\s+/g, " ");
  controleer(
    /Wat veranderde er in 2027/.test(volgende) &&
      /Wat veranderde er voor jou ten opzichte van 2026/.test(volgende) &&
      /Scenariolab/.test(volgende),
    "calculator: volgende stap naar Wat veranderde er in 2027 en het Scenariolab",
  );
  controleer(
    (await pg.locator(".jaar").count()) === 0,
    "calculator: het overzicht van 2027 staat op de 2027-pagina",
  );
  const leesSessie = () => pg.evaluate(() => sessionStorage.getItem("box1lab.invoer.v1"));
  const vink = pg.getByRole("navigation", { name: "Hoofdmenu" }).locator(".vink");
  controleer((await leesSessie()) === null, "formulier: het voorbeeld wordt niet bewaard");
  controleer(!(await vink.isVisible()), "menu: geen vinkje zonder eigen situatie");
  await pg.locator("#soort-0").selectOption("zzp");
  controleer(!(await pg.getByLabel("Vakantiegeld").isVisible()), "formulier: geen vakantiegeld bij zzp");
  controleer(await pg.getByText("Ik werk minstens").isVisible(), "formulier: urencriterium bij zzp");
  await pg.locator("#soort-0").selectOption("bijstand");
  await pg.waitForTimeout(300);
  controleer(
    !(await pg.locator("#bedrag-0").isVisible()) &&
      /netto per maand/.test((await pg.locator("form.invoer").textContent()) ?? ""),
    "formulier: bijstand volgt uit de norm, geen bedrag invullen",
  );
  controleer(
    /per maand over/.test((await pg.locator(".kernzin").textContent()) ?? ""),
    "calculator: rekent met de bijstandsnorm",
  );
  await pg.locator("#soort-0").selectOption("loondienst");
  controleer(
    await pg.locator("#premie-0").isVisible(),
    "formulier: eigen pensioenpremie invullen bij loondienst",
  );
  await pg.getByLabel("Per maand of per jaar").first().selectOption("maand");
  await pg.locator("#bedrag-0").fill("2700");
  await pg.waitForTimeout(300);
  const metDertiende = async (aan: boolean) => {
    await pg.getByLabel("13e maand").setChecked(aan);
    await pg.waitForTimeout(300);
    return (await pg.locator(".kernzin").textContent()) ?? "";
  };
  controleer(
    (await metDertiende(true)) !== (await metDertiende(false)),
    "formulier: vinkjes vakantiegeld en 13e maand, 13e maand rekent mee",
  );
  controleer(
    (await pg.locator(".voorbeeld").count()) === 0 &&
      /^\s*Je houdt/.test((await pg.locator(".kernzin").textContent()) ?? ""),
    "calculator: na aanpassen geen voorbeeld meer",
  );
  controleer(/2700/.test((await leesSessie()) ?? ""), "formulier: situatie bewaard voor dit tabblad");
  controleer(await vink.isVisible(), "menu: vinkje bij Jouw situatie");
  const leesApparaat = () => pg.evaluate(() => localStorage.getItem("box1lab.invoer.v1"));
  controleer(
    /2700/.test((await leesApparaat()) ?? ""),
    "formulier: standaard onthouden op dit apparaat (D-077)",
  );
  // Een nieuw tabblad heeft een lege sessie, maar het apparaat onthoudt het.
  const nieuwTabblad = await ctx.newPage();
  await nieuwTabblad.goto(`${BASIS}/jouw-situatie`, { waitUntil: "networkidle" });
  await nieuwTabblad.waitForTimeout(500);
  controleer(
    (await nieuwTabblad.locator("#bedrag-0").inputValue()) === "2700",
    "formulier: situatie terug in een nieuw tabblad",
  );
  await nieuwTabblad.close();
  await pg.getByLabel("Onthoud op dit apparaat").setChecked(false);
  await pg.waitForTimeout(300);
  controleer(
    (await leesApparaat()) === null && /2700/.test((await leesSessie()) ?? ""),
    "formulier: onthouden uitzetten bewaart alleen voor dit tabblad",
  );
  await pg.getByLabel("Onthoud op dit apparaat").setChecked(true);
  await pg.getByRole("button", { name: "Koop", exact: true }).click();
  await pg.getByRole("button", { name: "Rente uitrekenen" }).click();
  await pg.locator("#schuld").fill("300000");
  await pg.locator("#rentepercentage").fill("4");
  await pg.getByRole("button", { name: /Gebruik € 1\.000 per maand/ }).click();
  await pg.waitForTimeout(300);
  controleer(
    (await pg.locator("#rekenhulp").count()) === 0 &&
      (await pg.locator("#rente").inputValue()) === "1000" &&
      /"hypotheekrente":12000/.test((await leesSessie()) ?? ""),
    "formulier: hypotheekrente per maand, rekenhulp neemt de rente over en sluit",
  );
  await pg.getByRole("button", { name: "Huur", exact: true }).click();
  // Box 3 staat apart: een eigen zin onder de lijstjes, niet in de waterval (D-076, D-113).
  await pg.locator("#vermogen").fill("200000");
  await pg.waitForTimeout(300);
  controleer(
    /box 3-belasting zit niet in het bedrag bovenaan: €\s[\d.]+ per jaar/.test(
      (await pg.locator(".voetnoot").textContent()) ?? "",
    ) && !/Belasting box 3/.test((await pg.locator(".calculator").textContent()) ?? ""),
    "calculator: box 3 apart van wat je overhoudt",
  );
  await pg.locator("#vermogen").fill("0");
  // Huurtoeslag alleen voor een zelfstandige woning; bij een kamer staat er waarom (D-088).
  await pg.locator("#huur").fill("450");
  await pg.getByLabel(/Ik huur een hele woning/).setChecked(false);
  await pg.waitForTimeout(300);
  controleer(
    /Voor een kamer krijg je geen huurtoeslag/.test((await pg.locator(".let-op").textContent()) ?? ""),
    "calculator: een kamer krijgt geen huurtoeslag, met uitleg (D-088)",
  );
  await pg.getByLabel(/Ik huur een hele woning/).setChecked(true);
  await pg.waitForTimeout(300);
  controleer(
    (await pg.locator(".let-op").count()) === 0,
    "calculator: zelfstandige woning, geen uitleg nodig",
  );
  await pg.goto(`${BASIS}/lab`, { waitUntil: "networkidle" });
  // Zolang er niets veranderd is, toont het lab geen effecten (D-071); de situatiekolom staat er wel.
  await pg.waitForFunction(
    () => /2\.700/.test(document.querySelector("section.situatie")?.textContent ?? ""),
    null,
    {
      timeout: 30000,
    },
  );
  controleer(
    /Gerekend met jouw situatie[\s\S]*2\.700 per maand/.test(
      (await pg.locator("section.situatie").textContent()) ?? "",
    ),
    "lab: situatiekolom toont wat je hebt ingevuld",
  );
  await pg.getByRole("button", { name: "Algemene heffingskorting + € 500" }).first().click();
  await pg.waitForFunction(() => /Jij · €/.test(document.body.textContent ?? ""), null, { timeout: 30000 });
  controleer(true, "lab: jouw situatie gaat mee naar het lab");
  await pg.waitForFunction(
    () => /per maand\s+meer\s+over/.test(document.querySelector(".jouw")?.textContent ?? ""),
    null,
    { timeout: 30000 },
  );
  controleer(true, "lab: 'Wat betekent dit voor jou?' rekent mee met het scenario");
  await pg.goto(`${BASIS}/voorstellen/hogere-algemene-heffingskorting`, { waitUntil: "networkidle" });
  await pg.waitForFunction(
    () => /per maand\s+meer\s+over/.test(document.querySelector(".jouw")?.textContent ?? ""),
    null,
    { timeout: 30000 },
  );
  controleer(true, "voorstel: laat zien wat het voor jou betekent");
  controleer(
    /Gerekend met jouw situatie/.test((await pg.locator("section.situatie").textContent()) ?? ""),
    "voorstel: situatiekolom staat erbij",
  );
  await pg.goto(`${BASIS}/jouw-situatie`, { waitUntil: "networkidle" });
  controleer(
    (await pg.locator("#bedrag-0").inputValue()) === "2700",
    "formulier: situatie terug na navigeren",
  );
  controleer(
    /Wat doen de voorstellen met jou/.test((await pg.textContent("body")) ?? ""),
    "calculator: wat doen de voorstellen met jou",
  );
  await pg.getByRole("button", { name: "Wis mijn gegevens" }).click();
  await pg.waitForTimeout(300);
  controleer(
    (await leesSessie()) === null && (await leesApparaat()) === null,
    "formulier: wissen haalt de situatie weg, ook van het apparaat",
  );
  controleer(
    (await pg.locator("#bedrag-0").inputValue()) === "3858" && (await pg.locator(".voorbeeld").isVisible()),
    "formulier: na wissen staat het voorbeeld er weer",
  );
  await ctx.close();
} finally {
  await browser.close();
  server.kill();
}
console.log(fouten ? `${fouten} fout(en) in de console.` : "Geen fouten in de console.");
process.exit(fouten ? 1 : 0);
