/**
 * Les tests de @kaayezi/phone, avec le seul exécuteur de Node (`node --test`) :
 * chaque cas de conformite/cas/*.json, l'ordre des clés, la neutralité du code
 * et les données embarquées.
 *
 * KAAYEZI_CONFORMITE désigne un autre dossier de conformité (un jeu plus
 * complet tenu par les mainteneurs, par exemple) ; un jeu dont un export manque est sauté, et dit.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, join } from "node:path";
import { InvalidExportError, Referential, embedded, embeddedVersions } from "../src/index.ts";
import { manifest } from "../donnees/index.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const folder = process.env.KAAYEZI_CONFORMITE ?? join(here, "../../conformite");
const read = (path: string): string => readFileSync(path, "utf8");

interface CaseFile {
  exports: string[];
  cases: { id: string; input: string; country: string | null; expect: Record<string, unknown> }[];
}

let played = 0;
for (const file of readdirSync(join(folder, "cas")).filter((f) => f.endsWith(".json")).sort()) {
  const set = JSON.parse(read(join(folder, "cas", file))) as CaseFile;
  const paths = set.exports.map((p) => join(folder, "exports", `${p}.json`));
  const missing = paths.filter((p) => !existsSync(p)).map((p) => basename(p));
  if (missing.length > 0) {
    test(`${file}`, { skip: `export absent : ${missing.join(", ")}` }, () => {});
    continue;
  }
  const referential = new Referential(paths.map(read));
  for (const c of set.cases) {
    played++;
    test(`${basename(file, ".json")} · ${c.id}`, () => {
      const answer = referential.lookup(c.input, c.country) as unknown as Record<string, unknown>;
      assert.equal(answer.input, c.input);
      for (const [key, expected] of Object.entries(c.expect)) {
        assert.ok(key in answer, `clé « ${key} » absente`);
        assert.deepStrictEqual(answer[key], expected, `clé « ${key} »`);
      }
    });
  }
}

test("au moins un cas de conformité est rejoué", () => {
  assert.ok(played > 0);
});

test("la réponse a toujours les mêmes clés, dans le même ordre", () => {
  const xa = new Referential([read(join(folder, "exports/XA.json"))]);
  const keys = ["input", "valid", "reason", "country", "flag", "e164", "national", "display", "type", "range", "operator",
    "mobile_money", "ported", "suggestion", "warnings", "referential_version"];
  for (const input of ["70000000", "", "30000000", "abc", "+1"]) {
    assert.deepStrictEqual(Object.keys(xa.lookup(input, "XA")), keys, input);
  }
});

test("un export invalide est refusé, en entier", () => {
  for (const document of ['{"format": 2}', "[]", "pas du json"]) {
    assert.throws(() => new Referential([document]), InvalidExportError, document);
  }
});

test("le code ne nomme aucun pays, aucun indicatif, aucun opérateur réel", () => {
  const forbidden = /\b(CM|237|camtel|mtn|orange|nexttel|viettel|MOMO|cameroun|cameroon)\b/i;
  for (const file of readdirSync(join(here, "../src"))) {
    const found = read(join(here, "../src", file)).match(forbidden);
    assert.equal(found, null, `${file} contient « ${found?.[0]} »`);
  }
});

test("les données embarquées ont l'empreinte que dit le manifeste, et se chargent", () => {
  const sources = join(here, "../../donnees");
  for (const entry of manifest.exports) {
    const sha = createHash("sha256").update(readFileSync(join(sources, entry.file))).digest("hex");
    assert.equal(sha, entry.sha256, entry.file);
  }
  assert.equal(embedded().countries().length, manifest.exports.length);
  assert.deepStrictEqual(embeddedVersions().map((v) => v.version), manifest.exports.map((e) => e.version));
});
