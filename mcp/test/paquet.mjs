/**
 * Le serveur tel qu'il sera publié, essayé comme un client MCP le lance :
 * la CI construit les deux paquets npm (`npm pack`), les installe ensemble
 * dans un projet vide, y copie ce fichier avec client.mjs et conformite.mjs,
 * et le lance sur chaque version de Node promise par `engines`.
 *
 *   KAAYEZI_CONFORMITE=<dossier conformite> node --test paquet.mjs
 *
 * JavaScript simple, sans TypeScript : Node 18 et 20 ne lisent pas les .ts.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { start } from "./client.mjs";
import { replayConformance } from "./conformite.mjs";

const folder = process.env.KAAYEZI_CONFORMITE;
if (!folder) throw new Error("KAAYEZI_CONFORMITE : le dossier conformite/ du dépôt.");

const require = createRequire(import.meta.url);
const root = dirname(require.resolve("@kaayezi/mcp/package.json"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const bin = join(root, pkg.bin["kaayezi-mcp"]);

replayConformance(folder, (exportArgs) => start(process.execPath, [bin, ...exportArgs]));

test("la commande installée répond, comme npx la lance", () => {
  const command = join(process.cwd(), "node_modules", ".bin", process.platform === "win32" ? "kaayezi-mcp.cmd" : "kaayezi-mcp");
  const run = spawnSync(command, ["--version"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout.trim(), pkg.version);
});

test("le serveur dépend de @kaayezi/phone à la même version, et de rien d'autre", () => {
  assert.deepEqual(pkg.dependencies, { "@kaayezi/phone": pkg.version });
  const phone = JSON.parse(readFileSync(require.resolve("@kaayezi/phone/package.json"), "utf8"));
  assert.equal(phone.version, pkg.version);
});

test("le paquet porte son exécutable, ses sources, sa doc pour les agents et sa licence", () => {
  for (const file of ["bin/kaayezi-mcp.js", "src/server.js", "src/tools.js", "src/catalogue.js", "src/data.js",
    "src/stdio.js", "llms.txt", "README.md", "LICENSE"]) {
    assert.ok(existsSync(join(root, file)), file);
  }
  assert.ok(!existsSync(join(root, "test")), "les tests ne voyagent pas");
  assert.ok(!existsSync(join(root, "server.json")), "la fiche de l'annuaire ne voyage pas");
});
