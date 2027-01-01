import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_MAP, kalibratieJaren } from "@box1lab/engine/node";

/*
 * De herwogen populatie als statisch bestand voor de browser (gemaakt door `npm run kalibreer`), per jaar: het lab
 * laadt die van de site, en die van een ouder jaar pas als je een partij uit een verkiezing van dat jaar kiest (D-125).
 */
export function getStaticPaths() {
  return kalibratieJaren().map((jaar) => ({ params: { jaar: String(jaar) } }));
}

export const GET: APIRoute = ({ params }) =>
  new Response(readFileSync(join(DATA_MAP, `populatie/${params.jaar}.json`), "utf8"), {
    headers: { "Content-Type": "application/json" },
  });
