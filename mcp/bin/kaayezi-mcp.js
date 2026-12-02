#!/usr/bin/env node
/**
 * kaayezi-mcp : le serveur MCP de Kaayezi sur stdio.
 *
 *   npx -y @kaayezi/mcp                    # les versions embarquées dans @kaayezi/phone
 *   npx -y @kaayezi/mcp --exports <chemin> # des exports publiés (format 1) : un fichier ou un dossier, répétable
 *
 * Aucune clé, aucun compte, aucun appel réseau. La sortie d'erreur ne sert
 * qu'avant le service (option inconnue, export invalide) et ne cite aucune
 * saisie.
 */

import { readFileSync } from "node:fs";
import { createServer } from "../src/server.js";
import { serveStdio } from "../src/stdio.js";
import { embeddedData, exportsData } from "../src/data.js";

const root = new URL("../", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

const USAGE = `${pkg.name} ${pkg.version}: the Kaayezi MCP server, on stdio.

Usage:
  kaayezi-mcp                      serve the referential versions embedded in @kaayezi/phone
  kaayezi-mcp --exports <path>     serve published exports (format 1) instead: a file or a folder of *.json, repeatable
  kaayezi-mcp --version | --help

Configure it in an MCP client as the command "npx" with the arguments ["-y", "@kaayezi/mcp"].
`;

const args = process.argv.slice(2);
const exportPaths = [];
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--help" || arg === "-h") {
    process.stdout.write(USAGE);
    process.exit(0);
  } else if (arg === "--version") {
    process.stdout.write(`${pkg.version}\n`);
    process.exit(0);
  } else if (arg === "--exports" && i + 1 < args.length) {
    exportPaths.push(args[++i]);
  } else {
    process.stderr.write(`kaayezi-mcp: unknown or incomplete option.\n\n${USAGE}`);
    process.exit(2);
  }
}

let data;
try {
  data = exportPaths.length > 0 ? exportsData(exportPaths) : embeddedData();
} catch (e) {
  const reason = e instanceof Error && e.name === "InvalidExportError" ? e.message : "an export could not be read.";
  process.stderr.write(`kaayezi-mcp: nothing loaded, ${reason}\n`);
  process.exit(1);
}

const llms = readFileSync(new URL("llms.txt", root), "utf8");
const server = createServer({ data, name: pkg.name, version: pkg.version, readResource: () => llms });
serveStdio(server, process.stdin, process.stdout);
