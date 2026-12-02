/**
 * Pour les tests du dépôt seulement : `@kaayezi/phone` désigne les sources
 * voisines (js/src/index.ts), que Node 22.18 ou plus lit telles quelles.
 * Rien à installer, et le serveur essaie le moteur tel qu'il est dans ce
 * commit. Le paquet installé, lui, s'essaie par test/paquet.mjs.
 *
 *   node --import ./test/resoudre.mjs --test test/*.test.mjs
 */

import { registerHooks } from "node:module";

const engine = new URL("../../js/src/index.ts", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@kaayezi/phone") return { url: engine, format: "module-typescript", shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
