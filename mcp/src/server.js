/**
 * Le protocole MCP, écrit à la main sur JSON-RPC 2.0 : aucune dépendance.
 *
 * Deux époques de la spécification, lues le 2026-12-02 sur
 * modelcontextprotocol.io/specification :
 * - la révision courante, 2026-07-28, sans état : chaque requête porte sa
 *   version et les capacités du client dans `_meta` ; `server/discover`
 *   décrit le serveur ; chaque résultat porte `resultType`, et les listes
 *   leurs indications de cache (`ttlMs`, `cacheScope`) ;
 * - les révisions 2024-11-05 à 2025-11-25 : poignée de main `initialize`,
 *   puis des requêtes sans `_meta`, et `ping`.
 * Un serveur des deux époques choisit selon la façon dont le client ouvre
 * (révision 2026-07-28, « Versioning ») : c'est ce que fait celui-ci.
 *
 * Aucune entrée-sortie ici : `handle` reçoit un message déjà lu et rend la
 * réponse à écrire, ou null. Aucun message d'erreur ne reprend ce qu'il a reçu.
 */

import { TOOLS, createTools } from "./tools.js";

export const MODERN_VERSIONS = ["2026-07-28"];
export const LEGACY_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const META_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_CAPABILITIES = "io.modelcontextprotocol/clientCapabilities";
const META_SERVER_INFO = "io.modelcontextprotocol/serverInfo";

// Les listes ne changent qu'avec une nouvelle version du paquet, et ne portent rien de propre à un client.
const CACHE = { ttlMs: 3_600_000, cacheScope: "public" };

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const UNSUPPORTED_PROTOCOL_VERSION = -32022;

export const INSTRUCTIONS = "Kaayezi publishes a phone numbering referential, range by range, with dated evidence and "
  + "a confidence level. Call lookup_number instead of answering from memory about a number's validity, operator or "
  + "Mobile Money rail. With every answer, quote the referential_version and the range confidence. ported is null "
  + "(unknown): this server makes no network check. If list_countries is empty or lacks a country, say that Kaayezi "
  + "has no published data for it. This server stores and logs nothing.";

const RESOURCES = [
  {
    uri: "kaayezi://mcp/llms.txt",
    name: "llms.txt",
    title: "Kaayezi MCP server reference for agents",
    description: "Tools, answer keys, every code and the rules for agents.",
    mimeType: "text/markdown",
  },
];

const isPlainObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isRequestId = (v) => typeof v === "string" || Number.isInteger(v);

const error = (id, code, message, data) => {
  const response = { jsonrpc: "2.0" };
  if (id !== undefined) response.id = id;
  response.error = data === undefined ? { code, message } : { code, message, data };
  return response;
};

/**
 * Un serveur, avec l'état d'une connexion stdio : l'époque ancienne n'est
 * ouverte qu'après `initialize`.
 *
 * @param {{ data: import("./data.js").Data, name: string, version: string, readResource: (uri: string) => string }} options
 */
export function createServer({ data, name, version, readResource }) {
  const callTool = createTools(data, `${name} ${version}`);
  const serverInfo = {
    name,
    title: "Kaayezi",
    version,
    description: "Phone number lookups against the published Kaayezi referential, offline, with sourced confidence.",
  };
  const capabilities = { tools: {}, resources: {} };
  /** La version ancienne négociée par `initialize`, ou null. */
  let legacy = null;

  const methods = {
    "server/discover": () => ({
      supportedVersions: MODERN_VERSIONS, capabilities, instructions: INSTRUCTIONS, ...CACHE,
      _meta: { [META_SERVER_INFO]: serverInfo },
    }),
    ping: () => ({}),
    "tools/list": (params, modern) => {
      if (params.cursor !== undefined) throw new ProtocolError(INVALID_PARAMS, "Invalid cursor: this list has one page.");
      return { tools: TOOLS, ...(modern ? CACHE : {}) };
    },
    "tools/call": (params) => {
      if (typeof params.name !== "string") throw new ProtocolError(INVALID_PARAMS, "params.name must be a string.");
      if (params.arguments !== undefined && !isPlainObject(params.arguments)) {
        throw new ProtocolError(INVALID_PARAMS, "params.arguments must be a JSON object.");
      }
      const result = callTool(params.name, params.arguments);
      if (result === null) throw new ProtocolError(INVALID_PARAMS, "Unknown tool; call tools/list.");
      return result;
    },
    "resources/list": (params, modern) => {
      if (params.cursor !== undefined) throw new ProtocolError(INVALID_PARAMS, "Invalid cursor: this list has one page.");
      return { resources: RESOURCES, ...(modern ? CACHE : {}) };
    },
    "resources/read": (params, modern) => {
      const resource = RESOURCES.find((r) => r.uri === params.uri);
      if (!resource) throw new ProtocolError(INVALID_PARAMS, "Resource not found; call resources/list.");
      return { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: readResource(resource.uri) }],
        ...(modern ? CACHE : {}) };
    },
  };

  function initialize(params) {
    const requested = params.protocolVersion;
    legacy = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0];
    return { protocolVersion: legacy, capabilities, serverInfo, instructions: INSTRUCTIONS };
  }

  /**
   * Un message JSON-RPC déjà décodé (ou l'échec du décodage), et la réponse
   * à écrire ; null pour une notification ou une réponse du client.
   *
   * @param {unknown} message
   * @param {{ parseError?: boolean, tooLarge?: boolean }} [problem]
   */
  function handle(message, problem = {}) {
    if (problem.parseError) return error(undefined, PARSE_ERROR, "Parse error: invalid JSON.");
    if (problem.tooLarge) return error(undefined, INVALID_REQUEST, "Invalid request: message too large.");
    if (Array.isArray(message)) return error(undefined, INVALID_REQUEST, "Invalid request: batches are not supported.");
    if (!isPlainObject(message) || message.jsonrpc !== "2.0") return error(undefined, INVALID_REQUEST, "Invalid request.");

    const hasId = Object.hasOwn(message, "id");
    if (typeof message.method !== "string") {
      // Une réponse du client : ce serveur n'envoie aucune requête, il n'y a rien à en faire.
      if (hasId && (Object.hasOwn(message, "result") || Object.hasOwn(message, "error"))) return null;
      return error(hasId && isRequestId(message.id) ? message.id : undefined, INVALID_REQUEST, "Invalid request.");
    }
    if (!hasId) return null; // Notifications (initialisé, annulation, autres) : aucune réponse, rien à faire.
    if (!isRequestId(message.id)) return error(undefined, INVALID_REQUEST, "Invalid request: id must be a string or an integer.");

    const id = message.id;
    if (message.params !== undefined && !isPlainObject(message.params)) {
      return error(id, INVALID_PARAMS, "Invalid params: params must be a JSON object.");
    }
    const params = message.params ?? {};

    try {
      if (message.method === "initialize") return { jsonrpc: "2.0", id, result: initialize(params) };

      const meta = isPlainObject(params._meta) ? params._meta : {};
      const modern = Object.hasOwn(meta, META_VERSION);
      if (modern) {
        if (!MODERN_VERSIONS.includes(meta[META_VERSION])) {
          return error(id, UNSUPPORTED_PROTOCOL_VERSION, "Unsupported protocol version",
            { supported: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], requested: String(meta[META_VERSION]).slice(0, 32) });
        }
        if (!isPlainObject(meta[META_CAPABILITIES])) {
          return error(id, INVALID_PARAMS, `Invalid params: _meta must carry ${META_CAPABILITIES}.`);
        }
      } else if (legacy === null && message.method !== "ping") {
        return error(id, INVALID_PARAMS, `Invalid params: _meta must carry ${META_VERSION} (or send initialize first).`);
      }

      if (!Object.hasOwn(methods, message.method) || (!modern && message.method === "server/discover")) {
        return error(id, METHOD_NOT_FOUND, "Method not found.");
      }
      const result = methods[message.method](params, modern);
      return { jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result } : result };
    } catch (e) {
      if (e instanceof ProtocolError) return error(id, e.code, e.message);
      // Rien du détail : il pourrait reprendre une saisie.
      return error(id, INTERNAL_ERROR, "Internal error.");
    }
  }

  return { handle };
}

class ProtocolError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
