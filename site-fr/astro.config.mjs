import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import { SITE } from "./src/lib/site.ts";

// De Franse site staat naast de Nederlandse op GitHub Pages en bouwt daarom in site/dist (eerst de Nederlandse
// bouwen; zie `npm run build`). Naam en adres staan op één plek: src/lib/site.ts.
export default defineConfig({
  site: SITE.origine,
  base: SITE.base,
  outDir: "../site/dist/france",
  trailingSlash: "ignore",
  integrations: [
    svelte(),
    // De pagina met verzonnen kandidaten staat niet in de sitemap (en heeft noindex).
    sitemap({ filter: (pagina) => !pagina.includes("/presidentielle/exemple") }),
  ],
  build: { inlineStylesheets: "always" },
});
