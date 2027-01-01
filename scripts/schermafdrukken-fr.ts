/*
 * Controleert de Franse site in Chrome: alle pagina's in twee talen, op telefoon- en computerbreedte, licht en donker.
 * Meldt consolefouten, horizontaal scrollen en verzoeken naar andere sites, en test de taalknop en het rekenen.
 *
 * Gebruik: npm run build && npm run schermafdrukken:fr [-- uitvoermap]
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const uit = process.argv[2] ?? "schermafdrukken/fr";
mkdirSync(uit, { recursive: true });
const HOST = "http://localhost:4322";
const BASIS = `${HOST}/Box1lab/france`;
const PAGINAS = ["", "per", "labo", "presidentielle", "presidentielle/exemple", "methode", "a-propos"];

const server = spawn("npm", ["run", "preview", "-w", "site-fr", "--", "--port", "4322"], {
  shell: true,
  detached: true,
});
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
const controleer = (ok: boolean, wat: string) => {
  if (!ok) fouten++;
  console.log(`  ${ok ? "ok  " : "FOUT"} ${wat}`);
};
const extern = new Set<string>();
let teBreed = 0;
let console_ = 0;
try {
  for (const colorScheme of ["light", "dark"] as const)
    for (const width of [375, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
      const pg = await ctx.newPage();
      pg.on("request", (v) => {
        if (!v.url().startsWith(HOST) && !v.url().startsWith("data:")) extern.add(v.url());
      });
      pg.on("console", (m) => {
        if (m.type() !== "error") return;
        console_++;
        console.error(`  console (${width}px): ${m.text()}`);
      });
      pg.on("pageerror", (e) => {
        console_++;
        console.error(`  paginafout (${width}px): ${e.message}`);
      });
      for (const taal of ["", "en/"])
        for (const p of PAGINAS) {
          await pg.goto(`${BASIS}/${taal}${p}`, { waitUntil: "networkidle" });
          const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          if (over > 0) {
            teBreed++;
            console.error(`  te breed: /${taal}${p} (${width}px), ${over}px`);
          }
          const naam = `${taal ? "en" : "fr"}_${(p || "accueil").replaceAll("/", "_")}-${width}-${colorScheme}.png`;
          await pg.screenshot({ path: join(uit, naam), fullPage: true });
        }
      await ctx.close();
    }
  controleer(console_ === 0, "geen fouten in de console");
  controleer(teBreed === 0, "nergens horizontaal scrollen");
  controleer(extern.size === 0, `geen verzoeken naar andere sites ${[...extern].slice(0, 2).join(", ")}`);

  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const pg = await ctx.newPage();
  await pg.goto(`${BASIS}/`, { waitUntil: "networkidle" });
  const salaris = pg.getByLabel("Salaire brut par mois");
  await salaris.fill("3000");
  const groot = async () =>
    ((await pg.locator(".groot").first().textContent()) ?? "").replace(/\s+/g, " ").trim();
  controleer(/2 255 €/.test(await groot()), `3 000 € brut geeft 2 255 € per maand (${await groot()})`);

  const knop = pg.getByRole("link", { name: "English" });
  const doos = (await knop.boundingBox())!;
  controleer(
    doos.y < 70 && doos.x + doos.width > 340,
    `taalknop staat rechtsboven (${Math.round(doos.x)}, ${Math.round(doos.y)})`,
  );
  await knop.click();
  await pg.waitForLoadState("networkidle");
  controleer(pg.url() === `${BASIS}/en/`, `EN opent dezelfde pagina in het Engels (${pg.url()})`);
  controleer((await pg.locator("html").getAttribute("lang")) === "en", "de pagina heeft lang=en");
  controleer(
    (await pg.getByLabel("Gross pay per month").inputValue()) === "3000",
    "de ingevulde situatie blijft staan na het wisselen van taal",
  );
  controleer(
    (await pg.getByRole("link", { name: "English" }).getAttribute("aria-current")) === "true",
    "EN is gemarkeerd als huidige taal",
  );

  await pg.goto(`${BASIS}/labo#csg=0.038`, { waitUntil: "networkidle" });
  controleer(/^\+/.test(await groot()), `Labo leest de link en rekent (${await groot()})`);
  await pg.getByRole("link", { name: "English" }).click();
  await pg.waitForLoadState("networkidle");
  controleer(/en\/labo#csg=0\.038$/.test(pg.url()), `de Labo-stand gaat mee naar het Engels (${pg.url()})`);
  controleer(!/brut|3000|36000/.test(pg.url()), "je situatie staat niet in de link");

  await pg.goto(`${BASIS}/per`, { waitUntil: "networkidle" });
  const besparing = (await pg.locator(".kerngetal .w").first().textContent())!.trim();
  controleer(/320/.test(besparing), `PER: € 2.000 inleg bespaart 320 € (${besparing})`);

  await pg.goto(`${BASIS}/presidentielle`, { waitUntil: "networkidle" });
  const html = await pg.content();
  controleer(
    !/Attal|Glucksmann|Le Pen|Lisnard|Mélenchon|Retailleau/.test(html),
    "conceptprogramma's van echte kandidaten staan niet op de site",
  );
  controleer(
    /href="\/Box1lab\/"[^>]*>\s*Nederland/.test(html),
    "onderaan staat een link naar de Nederlandse versie",
  );
  const dist = "site/dist/france";
  controleer(
    !/noindex/.test(readFileSync(`${dist}/index.html`, "utf8")) &&
      /noindex/.test(readFileSync(`${dist}/presidentielle/exemple/index.html`, "utf8")) &&
      !/exemple/.test(readFileSync(`${dist}/sitemap-0.xml`, "utf8")),
    "zoekmachines: de site is vindbaar, de pagina met verzonnen kandidaten niet",
  );
} finally {
  await browser.close();
  try {
    process.kill(-server.pid!);
  } catch {
    /* al gestopt */
  }
}
if (fouten) {
  console.error(`${fouten} fout(en)`);
  process.exit(1);
}
