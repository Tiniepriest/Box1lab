/*
 * De gedeelde stijl als één bestand op een vast adres: /stijl.css (D-126). OpenTaxLab laadt dit bestand, zodat een
 * wijziging in tokens.css, global.css of kader.css meteen voor beide sites geldt. Deze site zelf bundelt de stijl.
 */
import global from "../styles/global.css?raw";
import kader from "../styles/kader.css?raw";
import tokens from "../styles/tokens.css?raw";

export function GET(): Response {
  const css = [tokens, global.replace('@import "./tokens.css";', ""), kader].join("\n");
  if (css.includes("@import")) throw new Error("stijl.css: voeg het nieuwe @import-bestand hier toe");
  return new Response(css, { headers: { "Content-Type": "text/css; charset=utf-8" } });
}
