/**
 * Rejouer les cas de conformité à travers le serveur : un processus par jeu
 * de cas, chargé de ses seuls exports (--exports), et chaque cas demandé
 * deux fois sur la même connexion, dans l'époque ancienne (après
 * initialize) et dans la courante (_meta). La réponse doit être celle que
 * fixe le cas, clé par clé, comme pour les bibliothèques.
 *
 * Partagé par les tests du dépôt et par l'essai du paquet installé.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { MODERN_META, start } from "./client.mjs";

/**
 * @param {string} folder Le dossier conformite/ (cas/ et exports/).
 * @param {(exportArgs: string[]) => ReturnType<typeof start>} launch
 */
export function replayConformance(folder, launch) {
  let played = 0;
  for (const file of readdirSync(join(folder, "cas")).filter((f) => f.endsWith(".json")).sort()) {
    const set = JSON.parse(readFileSync(join(folder, "cas", file), "utf8"));
    const paths = set.exports.map((p) => join(folder, "exports", `${p}.json`));
    if (!paths.every(existsSync)) {
      test(file, { skip: "export absent" }, () => {});
      continue;
    }
    played += set.cases.length;
    test(`conformité à travers le serveur · ${file}`, async (t) => {
      const client = launch(paths.flatMap((p) => ["--exports", p]));
      await client.request("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "conformite", version: "0" } });
      client.notify("notifications/initialized");
      for (const c of set.cases) {
        for (const era of ["2025-11-25", "2026-07-28"]) {
          await t.test(`${c.id} · ${era}`, async () => {
            const params = { name: "lookup_number", arguments: { numbers: [c.input], country: c.country } };
            if (era === "2026-07-28") params._meta = MODERN_META;
            const answer = await client.request("tools/call", params);
            assert.equal(answer.result.isError, false);
            const got = answer.result.structuredContent.results[0];
            assert.equal(got.input, c.input);
            for (const [key, expected] of Object.entries(c.expect)) {
              assert.deepStrictEqual(got[key], expected, `clé « ${key} »`);
            }
          });
        }
      }
      const { code, stderr } = await client.close();
      assert.equal(code, 0);
      assert.equal(stderr, "");
    });
  }
  test("au moins un cas de conformité est rejoué à travers le serveur", () => {
    assert.ok(played > 0);
  });
}
