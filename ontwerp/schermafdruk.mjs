// Schermafdrukken van een ontwerprichting: node ontwerp/schermafdruk.mjs ontwerp/richtingen/<map>
// Maakt <map>/schermafdrukken/<pagina>-<breedte>-<thema>[-heel].png en meldt horizontaal scrollen.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const map = process.argv[2];
if (!map) {
  console.error("Gebruik: node ontwerp/schermafdruk.mjs ontwerp/richtingen/<map>");
  process.exit(1);
}
const uit = resolve(map, "schermafdrukken");
mkdirSync(uit, { recursive: true });
const url = pathToFileURL(resolve(map, "index.html")).href;

const browser = await chromium.launch({ channel: "chrome" });
const fouten = [];
for (const pagina of ["home", "situatie"])
  for (const [breedte, hoogte] of [
    [1280, 900],
    [390, 844],
  ])
    for (const thema of ["light", "dark"]) {
      const pg = await browser.newPage({ viewport: { width: breedte, height: hoogte }, colorScheme: thema });
      pg.on("pageerror", (e) => fouten.push(`${pagina}-${breedte}-${thema}: ${e.message}`));
      await pg.goto(`${url}#${pagina}`, { waitUntil: "networkidle" });
      await pg.evaluate((t) => document.documentElement.setAttribute("data-theme", t), thema);
      await pg.waitForTimeout(400);
      const naam = `${uit}/${pagina}-${breedte}-${thema}`;
      await pg.screenshot({ path: `${naam}.png` });
      if (thema === "light") await pg.screenshot({ path: `${naam}-heel.png`, fullPage: true });
      const te = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (te > 0) fouten.push(`${pagina}-${breedte}-${thema}: ${te} px horizontaal scrollen`);
      await pg.close();
    }
await browser.close();
console.log(`Schermafdrukken in ${uit}`);
for (const f of fouten) console.log(`LET OP ${f}`);
