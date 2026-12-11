/**
 * Les tests du serveur MCP, avec le seul exécuteur de Node : le protocole
 * des deux époques, les outils, le respect des schémas de sortie, et les
 * règles du dépôt (aucun pays dans le code, aucune trace d'un numéro).
 *
 *   node --import ./test/resoudre.mjs --test test/*.test.mjs
 *
 * Les numéros des tests sont ceux du pays fictif XA (+990), jamais un vrai.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { embeddedVersions } from "kaayezi-phone";
import { CATALOGUE, codesOf } from "../src/catalogue.js";
import { TOOLS } from "../src/tools.js";
import { LEGACY_VERSIONS, MODERN_VERSIONS } from "../src/server.js";
import { MODERN_META, start } from "./client.mjs";
import { check } from "./schema.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..");
const exportsFolder = join(root, "../conformite/exports");
const bin = join(root, "bin/kaayezi-mcp.js");
const hook = join(here, "resoudre.mjs");
const read = (path) => readFileSync(path, "utf8");

const server = (...args) => start(process.execPath, ["--import", hook, bin, ...args]);
const fictitious = () => server("--exports", exportsFolder);
const schemaOf = (name) => TOOLS.find((t) => t.name === name).outputSchema;

async function legacyOpen(client, version = "2025-11-25") {
  const answer = await client.request("initialize", {
    protocolVersion: version, capabilities: {}, clientInfo: { name: "kaayezi-test", version: "0" },
  });
  client.notify("notifications/initialized");
  return answer;
}

async function closedCleanly(client) {
  const { code, stderr } = await client.close();
  assert.equal(code, 0, "le serveur sort sans erreur quand son entrée se ferme");
  assert.equal(stderr, "", "rien sur la sortie d'erreur pendant le service");
}

test("époque ancienne : initialize négocie la version, puis tools/list sans _meta", async () => {
  const client = fictitious();
  const init = await legacyOpen(client);
  assert.equal(init.result.protocolVersion, "2025-11-25");
  assert.deepEqual(init.result.capabilities, { tools: {}, resources: {} });
  assert.equal(init.result.serverInfo.name, "kaayezi-mcp");
  assert.match(init.result.instructions, /ported is null/);

  const list = await client.request("tools/list");
  assert.deepEqual(list.result.tools.map((t) => t.name), ["lookup_number", "list_countries", "explain_result"]);
  assert.equal(list.result.resultType, undefined, "pas de champ de 2026-07-28 dans l'époque ancienne");
  assert.deepEqual((await client.request("ping")).result, {});
  await closedCleanly(client);
});

test("époque ancienne : une version connue est rendue telle quelle, une inconnue reçoit la plus récente", async () => {
  for (const [asked, expected] of [["2025-06-18", "2025-06-18"], ["2024-11-05", "2024-11-05"], ["1999-01-01", LEGACY_VERSIONS[0]]]) {
    const client = fictitious();
    assert.equal((await legacyOpen(client, asked)).result.protocolVersion, expected, asked);
    await closedCleanly(client);
  }
});

test("époque courante : server/discover et des résultats avec resultType, ttlMs et cacheScope", async () => {
  const client = fictitious();
  const discover = await client.request("server/discover", { _meta: MODERN_META });
  assert.equal(discover.result.resultType, "complete");
  assert.deepEqual(discover.result.supportedVersions, MODERN_VERSIONS);
  assert.deepEqual(discover.result.capabilities, { tools: {}, resources: {} });
  assert.equal(discover.result._meta["io.modelcontextprotocol/serverInfo"].name, "kaayezi-mcp");
  assert.equal(typeof discover.result.ttlMs, "number");
  assert.equal(discover.result.cacheScope, "public");

  const list = await client.request("tools/list", { _meta: MODERN_META });
  assert.equal(list.result.resultType, "complete");
  assert.equal(list.result.cacheScope, "public");
  assert.equal(list.result.nextCursor, undefined);

  const call = await client.request("tools/call", { _meta: MODERN_META, name: "list_countries", arguments: {} });
  assert.equal(call.result.resultType, "complete");
  assert.equal(call.result.ttlMs, undefined, "un appel d'outil ne porte pas d'indication de cache");
  await closedCleanly(client);
});

test("époque courante : version inconnue, capacités absentes, et rien sans _meta ni initialize", async () => {
  const client = fictitious();
  const unsupported = await client.request("tools/list", {
    _meta: { ...MODERN_META, "io.modelcontextprotocol/protocolVersion": "1999-01-01" },
  });
  assert.equal(unsupported.error.code, -32022);
  assert.deepEqual(unsupported.error.data, { supported: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], requested: "1999-01-01" });

  const { ["io.modelcontextprotocol/clientCapabilities"]: _, ...withoutCapabilities } = MODERN_META;
  assert.equal((await client.request("tools/list", { _meta: withoutCapabilities })).error.code, -32602);
  assert.equal((await client.request("tools/list")).error.code, -32602, "ni _meta ni initialize");
  assert.equal((await client.request("server/discover")).error.code, -32602);
  await closedCleanly(client);
});

test("erreurs JSON-RPC : méthode, outil, curseur, lot, JSON invalide, id nul", async () => {
  const client = fictitious();
  const meta = { _meta: MODERN_META };
  assert.equal((await client.request("prompts/list", meta)).error.code, -32601);
  assert.equal((await client.request("tools/call", { ...meta, name: "nope" })).error.code, -32602);
  assert.equal((await client.request("tools/list", { ...meta, cursor: "x" })).error.code, -32602);

  const batch = await client.raw(JSON.stringify([{ jsonrpc: "2.0", id: 9, method: "ping" }]));
  assert.equal(batch.error.code, -32600);
  assert.equal("id" in batch, false);

  const parse = await client.raw('{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"numbers":["+990 7');
  assert.equal(parse.error.code, -32700);
  assert.equal("id" in parse, false);

  assert.equal((await client.raw('{"jsonrpc":"2.0","id":null,"method":"ping"}')).error.code, -32600);
  await closedCleanly(client);
});

test("lookup_number : la réponse du moteur, sa source datée, et le schéma de sortie respecté", async () => {
  const client = fictitious();
  const answer = await client.request("tools/call", {
    _meta: MODERN_META, name: "lookup_number", arguments: { numbers: ["+990 70 00 00 00", "30000000", "abc"], country: "XA" },
  });
  const result = answer.result;
  assert.equal(result.isError, false);
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent, "le texte est le JSON structuré");
  assert.deepEqual(check(schemaOf("lookup_number"), result.structuredContent), []);

  const [valid, unassigned, garbage] = result.structuredContent.results;
  assert.equal(valid.valid, true);
  assert.equal(valid.ported, null);
  assert.equal(valid.operator.basis, "prefix");
  assert.equal(valid.referential_version, "XA 2026.11.1");
  assert.equal(unassigned.reason, "RANGE_UNASSIGNED");
  assert.equal(garbage.reason, "INVALID_CHARACTERS");

  const source = result.structuredContent.source;
  assert.equal(source.network_check, false);
  assert.match(source.note, /ported is always null/);
  assert.deepEqual(source.referentials.map((r) => [r.country, r.version, r.published_at, r.origin]),
    [["XA", "XA 2026.11.1", "2026-11-25T00:00:00Z", "fixture"], ["XB", "XB 2026.11.1", "2026-11-25T00:00:00Z", "fixture"]]);
  assert.match(source.referentials[0].sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(result.structuredContent.notices.map((n) => n.code), ["TEST_DATA"]);

  const unknown = await client.request("tools/call", {
    _meta: MODERN_META, name: "lookup_number", arguments: { numbers: ["70000000"], country: "XC" },
  });
  assert.equal(unknown.result.structuredContent.results[0].reason, "COUNTRY_UNKNOWN");
  assert.equal(unknown.result.structuredContent.notices[0].code, "COUNTRY_NOT_LOADED");
  await closedCleanly(client);
});

test("une erreur ne répète jamais la saisie reçue", async () => {
  const client = fictitious();
  await legacyOpen(client);
  const secret = "+99070000000";
  const cases = [
    { numbers: [Number(secret.slice(1))] },
    { numbers: [secret], country: secret },
    { numbers: [`${secret}${"0".repeat(80)}`] },
    { numbers: [secret], extra: secret },
    { numbers: secret },
  ];
  for (const args of cases) {
    const answer = await client.request("tools/call", { name: "lookup_number", arguments: args });
    assert.equal(answer.result.isError, true, JSON.stringify(args));
    assert.equal(answer.result.structuredContent, undefined);
    assert.ok(!answer.result.content[0].text.includes(secret.slice(4)), answer.result.content[0].text);
  }
  const explain = await client.request("tools/call", { name: "explain_result", arguments: { codes: ["ported", secret] } });
  assert.deepEqual(explain.result.structuredContent.unknown_positions, [1]);
  assert.ok(!explain.result.content[0].text.includes(secret.slice(4)));
  for (const line of client.lines) {
    const message = JSON.parse(line);
    if (message.error) assert.ok(!JSON.stringify(message.error).includes(secret.slice(4)));
  }
  await closedCleanly(client);
});

test("list_countries et explain_result respectent leur schéma de sortie", async () => {
  const client = fictitious();
  await legacyOpen(client);
  const countries = await client.request("tools/call", { name: "list_countries" });
  assert.deepEqual(check(schemaOf("list_countries"), countries.result.structuredContent), []);
  assert.deepEqual(countries.result.structuredContent.countries.map((c) => c.country), ["XA", "XB"]);
  assert.equal(countries.result.structuredContent.embedded, false);

  const all = await client.request("tools/call", { name: "explain_result", arguments: {} });
  assert.deepEqual(check(schemaOf("explain_result"), all.result.structuredContent), []);
  assert.equal(all.result.structuredContent.entries.length, CATALOGUE.length);
  const some = await client.request("tools/call", { name: "explain_result", arguments: { codes: ["regulator_only", "ported"] } });
  assert.deepEqual(some.result.structuredContent.entries.map((e) => e.code), ["regulator_only", "ported"]);
  await closedCleanly(client);
});

test("la ressource llms.txt se liste et se lit ; une adresse inconnue rend -32602", async () => {
  const client = fictitious();
  await legacyOpen(client);
  const list = await client.request("resources/list");
  assert.deepEqual(list.result.resources.map((r) => r.uri), ["kaayezi://mcp/llms.txt"]);
  const contents = (await client.request("resources/read", { uri: "kaayezi://mcp/llms.txt" })).result.contents;
  assert.equal(contents[0].text, read(join(root, "llms.txt")));
  assert.equal((await client.request("resources/read", { uri: "kaayezi://nope" })).error.code, -32602);
  await closedCleanly(client);
});

test("sans pays embarqué, le serveur le dit au lieu d'inventer", { skip: embeddedVersions().length > 0 && "un pays est embarqué" }, async () => {
  const client = server();
  await legacyOpen(client);
  const countries = (await client.request("tools/call", { name: "list_countries" })).result.structuredContent;
  assert.deepEqual(countries.countries, []);
  assert.equal(countries.embedded, true);
  assert.equal(countries.notices[0].code, "NO_REFERENTIAL_LOADED");
  const lookup = (await client.request("tools/call", { name: "lookup_number", arguments: { numbers: ["+990 70 00 00 00"] } }))
    .result.structuredContent;
  assert.equal(lookup.results[0].reason, "COUNTRY_UNKNOWN");
  assert.equal(lookup.results[0].valid, false);
  assert.deepEqual(lookup.notices.map((n) => n.code), ["NO_REFERENTIAL_LOADED"]);
  await closedCleanly(client);
});

test("une graine embarquée en préversion est dite : origine et avis PREVIEW_DATA", { skip: !embeddedVersions().some((v) => v.origin === "seed") && "aucune graine embarquée" }, async () => {
  const client = server();
  await legacyOpen(client);
  const countries = (await client.request("tools/call", { name: "list_countries" })).result.structuredContent;
  assert.deepEqual(countries.countries.map((c) => [c.country, c.version, c.origin]),
    embeddedVersions().map((v) => [v.country, v.version, v.origin]));
  assert.deepEqual(countries.notices.map((n) => n.code), ["PREVIEW_DATA"]);
  await closedCleanly(client);
});

test("un export invalide arrête le serveur avant tout service, sans rien charger", async () => {
  const client = server("--exports", join(root, "package.json"));
  const { code, stderr } = await client.close();
  assert.equal(code, 1);
  assert.match(stderr, /nothing loaded/);
  assert.equal(client.lines.length, 0);
});

test("les noms d'outils suivent la spécification, et chaque schéma d'entrée est un objet", () => {
  for (const tool of TOOLS) {
    assert.match(tool.name, /^[A-Za-z0-9_.-]{1,128}$/);
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(tool.outputSchema.type, "object");
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.openWorldHint, false);
    assert.match(tool.description, /\.$/);
  }
});

test("le catalogue d'explain_result explique chaque code du moteur", () => {
  const ts = read(join(root, "../js/src/index.ts"));
  const typeCodes = (name) => [...ts.match(new RegExp(`export type ${name} =([^;]*);`))[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
  const constCodes = (name) => [...ts.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(codesOf("reason"), typeCodes("Reason"));
  assert.deepEqual(codesOf("warning"), typeCodes("Warning"));
  assert.deepEqual(codesOf("confidence"), constCodes("CONFIDENCES"));
  assert.deepEqual(codesOf("source"), constCodes("SOURCES"));
  assert.deepEqual(codesOf("operator_state"), constCodes("OPERATOR_STATES"));
  assert.deepEqual(codesOf("type"), [...constCodes("RANGE_TYPES"), "short_code"]);
});

const sourceFiles = () => [
  ...readdirSync(join(root, "src")).map((f) => join(root, "src", f)),
  bin,
];

test("le code ne nomme aucun pays, aucun indicatif, aucun opérateur réel", () => {
  const forbidden = /\b(CM|237|camtel|mtn|orange|nexttel|viettel|MOMO|cameroun|cameroon)\b/i;
  for (const file of sourceFiles()) {
    const found = read(file).match(forbidden);
    assert.equal(found, null, `${file} contient « ${found?.[0]} »`);
  }
});

test("le code n'écrit rien, ne journalise rien, n'appelle aucun réseau", () => {
  const forbidden = /\b(writeFile|appendFile|createWriteStream|console\.|fetch\(|node:https?|node:net|node:dgram|node:tls|XMLHttpRequest|WebSocket)/;
  for (const file of sourceFiles()) {
    const found = read(file).match(forbidden);
    assert.equal(found, null, `${file} contient « ${found?.[0]} »`);
  }
});
