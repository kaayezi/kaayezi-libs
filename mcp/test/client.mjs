/**
 * Un petit client MCP de test : lance le serveur comme un client le lance
 * (un processus, stdio), écrit une requête par ligne et attend sa réponse.
 * JavaScript simple : il sert aussi à l'essai du paquet installé (Node 18).
 */

import { spawn } from "node:child_process";

export const MODERN_META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "kaayezi-test", version: "0" },
  "io.modelcontextprotocol/clientCapabilities": {},
};

/**
 * @param {string} command
 * @param {string[]} args
 */
export function start(command, args) {
  const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
  const lines = [];
  const waiting = new Map();
  let stderr = "";
  let rest = "";
  let nextId = 1;

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    rest += chunk;
    let end;
    while ((end = rest.indexOf("\n")) !== -1) {
      const line = rest.slice(0, end);
      rest = rest.slice(end + 1);
      lines.push(line);
      const message = JSON.parse(line);
      const key = JSON.stringify(message.id ?? null);
      const resolve = waiting.get(key);
      if (resolve) {
        waiting.delete(key);
        resolve(message);
      }
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const exited = new Promise((resolve) => child.on("close", (code) => resolve(code)));

  return {
    /** Chaque ligne écrite par le serveur, telle quelle. */
    lines,
    /** Envoie une requête (un id est donné s'il manque) et attend sa réponse. */
    request(method, params, id = nextId++) {
      const message = { jsonrpc: "2.0", id, method };
      if (params !== undefined) message.params = params;
      return this.raw(JSON.stringify(message), id);
    },
    /** Envoie une ligne brute ; attend la réponse portant cet id (null : sans id). */
    raw(line, id = null) {
      const answer = new Promise((resolve) => waiting.set(JSON.stringify(id), resolve));
      child.stdin.write(`${line}\n`);
      return answer;
    },
    notify(method, params) {
      const message = { jsonrpc: "2.0", method };
      if (params !== undefined) message.params = params;
      child.stdin.write(`${JSON.stringify(message)}\n`);
    },
    /** Ferme l'entrée ; rend le code de sortie et la sortie d'erreur. */
    async close() {
      child.stdin.end();
      const code = await exited;
      return { code, stderr };
    },
  };
}
