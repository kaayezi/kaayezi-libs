/**
 * Le paquet tel qu'il sera publié, essayé comme un utilisateur l'essaie :
 * la CI le construit (`npm pack`), l'installe dans un projet vide, y copie
 * ce fichier et le lance sur chaque version de Node promise par `engines`.
 * Il importe `@kaayezi/phone` par son nom, donc par `exports` et `dist/`,
 * jamais par les sources.
 *
 *   KAAYEZI_CONFORMITE=<dossier conformite> node --test paquet.mjs
 *
 * JavaScript simple, sans TypeScript : Node 18 et 20 ne lisent pas les .ts.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { InvalidExportError, Referential, embedded, embeddedVersions, lookup } from "@kaayezi/phone";

const folder = process.env.KAAYEZI_CONFORMITE;
if (!folder) throw new Error("KAAYEZI_CONFORMITE : le dossier conformite/ du dépôt.");
const read = (path) => readFileSync(path, "utf8");

let played = 0;
for (const file of readdirSync(join(folder, "cas")).filter((f) => f.endsWith(".json")).sort()) {
  const set = JSON.parse(read(join(folder, "cas", file)));
  const paths = set.exports.map((p) => join(folder, "exports", `${p}.json`));
  if (!paths.every(existsSync)) continue;
  const referential = new Referential(paths.map(read));
  for (const c of set.cases) {
    played++;
    test(`${file} · ${c.id}`, () => {
      const answer = referential.lookup(c.input, c.country);
      for (const [key, expected] of Object.entries(c.expect)) {
        assert.deepStrictEqual(answer[key], expected, `clé « ${key} »`);
      }
    });
  }
}

test("au moins un cas de conformité est rejoué", () => {
  assert.ok(played > 0);
});

test("l'API publique est complète", () => {
  assert.equal(typeof lookup, "function");
  assert.ok(Array.isArray(embeddedVersions()));
  assert.ok(embedded() instanceof Referential);
  assert.throws(() => new Referential(["[]"]), InvalidExportError);
});

test("le paquet porte ses types, ses données, sa doc pour les agents et ses licences", () => {
  const root = dirname(createRequire(import.meta.url).resolve("@kaayezi/phone/package.json"));
  for (const file of ["dist/index.js", "dist/index.d.ts", "donnees/index.js", "donnees/index.d.ts",
    "donnees/LICENSE", "llms.txt", "README.md", "LICENSE"]) {
    assert.ok(existsSync(join(root, file)), file);
  }
  assert.ok(!existsSync(join(root, "src")), "les sources TypeScript ne voyagent pas");
  assert.ok(!existsSync(join(root, "test")), "les tests ne voyagent pas");
});
