/**
 * Les trois outils du serveur : leur définition (noms, descriptions et
 * schémas en anglais, stables) et ce qu'ils répondent.
 *
 * Règles tenues ici :
 * - chaque réponse dit d'où elle vient et de quand (`source`) ;
 * - `ported` reste null : aucune vérification réseau ;
 * - un message d'erreur décrit le champ fautif, jamais la valeur reçue ;
 * - rien ne s'écrit, rien ne se garde : la saisie ne fait que passer.
 */

import { CATALOGUE, codesOf } from "./catalogue.js";

export const MAX_NUMBERS = 100;
const MAX_INPUT_LENGTH = 64;
const MAX_CODES = 50;

const PORTED_NOTE = "Offline answer from the referential versions listed here. ported is always null (unknown): "
  + "this server makes no network check, so it cannot tell whether a number is active or moved to another operator.";

const NOTICES = {
  NO_REFERENTIAL_LOADED: "No Kaayezi referential is loaded: this server release embeds no published country (or the export files given "
    + "hold none). "
    + "Do not answer from memory; tell the user that no verified data is available.",
  COUNTRY_NOT_LOADED: "At least one answer is COUNTRY_UNKNOWN: that country or calling code is not in the loaded data "
    + "(see list_countries). Do not fill the gap from memory.",
  PREVIEW_DATA: "Some loaded data is a preview (origin \"seed\"): the compiled seed of a country, embedded in a 0.x "
    + "release before its first publication. Trust each range only as far as its confidence says, and tell the user "
    + "the data is a preview.",
  TEST_DATA: "Some loaded data is neither a publication nor a preview (origin is not \"publication\" or \"seed\"), "
    + "for example the fictitious test countries: it describes no real network.",
};

// Les schémas : JSON Schema 2020-12, le dialecte par défaut de MCP.
const nullable = (type) => ({ type: [type, "null"] });

const SOURCE_SCHEMA = {
  type: "object",
  description: "Where and when the answer comes from.",
  properties: {
    publisher: { const: "Kaayezi" },
    server: { type: "string", description: "Server package and version." },
    data_license: { type: "string", description: "License of the referential data; credit Kaayezi and the version." },
    network_check: { const: false, description: "Always false: no network is contacted." },
    referentials: {
      type: "array",
      items: {
        type: "object",
        properties: {
          country: { type: "string", description: "ISO 3166-1 alpha-2." },
          version: { type: "string", description: "Referential version label." },
          published_at: { ...nullable("string"), description: "Publication date, ISO 8601 UTC." },
          sha256: { type: "string", description: "SHA-256 of the export file." },
          origin: { ...nullable("string"), description: "\"publication\" for published data, \"seed\" for a preview." },
        },
        required: ["country", "version", "published_at", "sha256", "origin"],
      },
    },
    note: { type: "string" },
  },
  required: ["publisher", "server", "data_license", "network_check", "referentials", "note"],
};

const NOTICES_SCHEMA = {
  type: "array",
  description: "Stable codes about the data behind the answer; read them before answering.",
  items: {
    type: "object",
    properties: { code: { enum: Object.keys(NOTICES) }, message: { type: "string" } },
    required: ["code", "message"],
  },
};

const RESULT_SCHEMA = {
  type: "object",
  description: "The answer of the engine, the same keys as POST /v1/numbers/lookup of the Kaayezi API.",
  properties: {
    input: { type: "string" },
    valid: { type: "boolean" },
    reason: { enum: [...codesOf("reason"), null] },
    country: nullable("string"),
    flag: nullable("string"),
    e164: nullable("string"),
    national: nullable("string"),
    display: nullable("string"),
    type: { enum: [...codesOf("type"), null] },
    range: {
      type: ["object", "null"],
      properties: {
        prefix: { type: "string" },
        confidence: { enum: codesOf("confidence") },
        sources: { type: "array", items: { enum: codesOf("source") } },
      },
      required: ["prefix", "confidence", "sources"],
    },
    operator: {
      type: ["object", "null"],
      properties: {
        code: { type: "string" },
        name: { type: "string" },
        state: { enum: codesOf("operator_state") },
        basis: { const: "prefix" },
      },
      required: ["code", "name", "state", "basis"],
    },
    mobile_money: {
      type: ["object", "null"],
      properties: { rail: { type: "string" }, basis: { const: "prefix" } },
      required: ["rail", "basis"],
    },
    ported: { type: "null", description: "Always null: unknown without a network check." },
    suggestion: nullable("string"),
    warnings: { type: "array", items: { enum: codesOf("warning") } },
    referential_version: nullable("string"),
  },
  required: ["input", "valid", "reason", "country", "flag", "e164", "national", "display", "type", "range",
    "operator", "mobile_money", "ported", "suggestion", "warnings", "referential_version"],
};

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/** Les définitions renvoyées par tools/list, dans un ordre fixe. */
export const TOOLS = [
  {
    name: "lookup_number",
    title: "Look up phone numbers",
    description: "Validate, normalize and classify phone numbers against the published Kaayezi referential: type, "
      + "E.164 and display formats, operator and Mobile Money rail deduced from the number's range (basis \"prefix\"), "
      + "the range's confidence level and evidence kinds, and the referential version that answered. Offline: it "
      + "contacts no network, so it cannot tell whether a line exists, is active or was ported (ported is always null, "
      + `meaning unknown). Up to ${MAX_NUMBERS} numbers per call, one country context per call (ISO 3166-1 alpha-2; `
      + "optional when the numbers start with + and a calling code). A country that is not loaded answers "
      + "COUNTRY_UNKNOWN: call list_countries and do not answer from memory. Branch on the stable codes in reason and "
      + "warnings; show suggestion to the user, never apply it silently. Numbers are neither stored nor logged.",
    inputSchema: {
      type: "object",
      properties: {
        numbers: {
          type: "array",
          description: "Phone numbers as typed, national or international. Even one number goes in a list.",
          items: { type: "string", maxLength: MAX_INPUT_LENGTH },
          minItems: 1,
          maxItems: MAX_NUMBERS,
        },
        country: {
          ...nullable("string"),
          pattern: "^[A-Za-z]{2}$",
          description: "ISO 3166-1 alpha-2 country for national inputs, for example XA.",
        },
      },
      required: ["numbers"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        results: { type: "array", items: RESULT_SCHEMA, description: "One answer per number, in the same order." },
        notices: NOTICES_SCHEMA,
        source: SOURCE_SCHEMA,
      },
      required: ["results", "notices", "source"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "list_countries",
    title: "List loaded countries",
    description: "List the countries whose referential this server has loaded: version label, publication date (UTC), "
      + "SHA-256 of the export and origin. An empty list means no Kaayezi referential is published in this server "
      + "release: say that no verified data is available rather than guessing. The data changes only with a new "
      + "server release.",
    inputSchema: { type: "object", additionalProperties: false },
    outputSchema: {
      type: "object",
      properties: {
        countries: SOURCE_SCHEMA.properties.referentials,
        embedded: { type: "boolean", description: "true: the versions embedded in the server package." },
        notices: NOTICES_SCHEMA,
        source: SOURCE_SCHEMA,
      },
      required: ["countries", "embedded", "notices", "source"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "explain_result",
    title: "Explain answer codes",
    description: "Explain the codes and fields of a lookup_number answer, in English and French: reason, warnings, "
      + "range.confidence, range.sources, operator.state, type, and the fields ported, basis, suggestion, valid and "
      + "referential_version. Without arguments it returns the whole catalogue. It explains codes; it looks nothing up.",
    inputSchema: {
      type: "object",
      properties: {
        codes: {
          type: "array",
          description: "Codes or field names to explain, for example [\"regulator_only\", \"ported\"].",
          items: { type: "string", maxLength: MAX_INPUT_LENGTH },
          minItems: 1,
          maxItems: MAX_CODES,
        },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        entries: {
          type: "array",
          items: {
            type: "object",
            properties: {
              code: { type: "string" },
              kind: { enum: [...new Set(CATALOGUE.map((e) => e.kind))] },
              en: { type: "string" },
              fr: { type: "string" },
            },
            required: ["code", "kind", "en", "fr"],
          },
        },
        unknown_positions: {
          type: "array",
          items: { type: "integer" },
          description: "Zero-based positions of the requested codes that are not in the catalogue.",
        },
        source: SOURCE_SCHEMA,
      },
      required: ["entries", "unknown_positions", "source"],
    },
    annotations: READ_ONLY,
  },
];

/** Une erreur d'exécution d'outil : un message sur le champ, jamais sur la valeur. */
class ArgumentError extends Error {}

const isPlainObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

function checkKeys(args, allowed) {
  if (!isPlainObject(args)) throw new ArgumentError("arguments must be a JSON object.");
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) throw new ArgumentError(`Unexpected argument; allowed: ${allowed.join(", ") || "none"}.`);
  }
}

function checkStrings(list, field, max) {
  if (!Array.isArray(list) || list.length < 1 || list.length > max) {
    throw new ArgumentError(`${field} must be a list of 1 to ${max} strings.`);
  }
  list.forEach((item, i) => {
    if (typeof item !== "string") throw new ArgumentError(`${field}[${i}] must be a string.`);
    if (item.length > MAX_INPUT_LENGTH) throw new ArgumentError(`${field}[${i}] is longer than ${MAX_INPUT_LENGTH} characters.`);
  });
}

const notice = (code) => ({ code, message: NOTICES[code] });

/**
 * Les outils, liés aux données chargées.
 *
 * @param {import("./data.js").Data} data
 * @param {string} server Nom et version du serveur, par exemple « kaayezi-mcp 0.1.0 ».
 */
export function createTools(data, server) {
  const source = () => ({
    publisher: "Kaayezi",
    server,
    data_license: "CC-BY-4.0",
    network_check: false,
    referentials: data.loaded.map((l) => ({ ...l })),
    note: PORTED_NOTE,
  });

  const dataNotices = () => {
    const list = [];
    if (data.loaded.length === 0) list.push(notice("NO_REFERENTIAL_LOADED"));
    if (data.loaded.some((l) => l.origin === "seed")) list.push(notice("PREVIEW_DATA"));
    if (data.loaded.some((l) => l.origin !== "publication" && l.origin !== "seed")) list.push(notice("TEST_DATA"));
    return list;
  };

  const handlers = {
    lookup_number(args) {
      checkKeys(args, ["numbers", "country"]);
      checkStrings(args.numbers, "numbers", MAX_NUMBERS);
      const country = args.country ?? null;
      if (country !== null && (typeof country !== "string" || !/^[A-Za-z]{2}$/.test(country))) {
        throw new ArgumentError("country must be null or a two-letter ISO 3166-1 alpha-2 code.");
      }
      const results = args.numbers.map((n) => data.engine.lookup(n, country));
      const notices = dataNotices();
      if (data.loaded.length > 0 && results.some((r) => r.reason === "COUNTRY_UNKNOWN")) {
        notices.splice(0, 0, notice("COUNTRY_NOT_LOADED"));
      }
      return { results, notices, source: source() };
    },

    list_countries(args) {
      checkKeys(args, []);
      return { countries: data.loaded.map((l) => ({ ...l })), embedded: data.embedded, notices: dataNotices(), source: source() };
    },

    explain_result(args) {
      checkKeys(args, ["codes"]);
      if (args.codes === undefined) return { entries: CATALOGUE.map((e) => ({ ...e })), unknown_positions: [], source: source() };
      checkStrings(args.codes, "codes", MAX_CODES);
      const entries = [];
      const unknown = [];
      args.codes.forEach((code, i) => {
        const entry = CATALOGUE.find((e) => e.code === code);
        if (entry) entries.push({ ...entry });
        else unknown.push(i);
      });
      return { entries, unknown_positions: unknown, source: source() };
    },
  };

  /**
   * Appelle un outil. `null` si l'outil n'existe pas (erreur de protocole) ;
   * sinon le résultat de tools/call, erreur d'arguments comprise.
   */
  return function call(name, args) {
    if (!Object.hasOwn(handlers, name)) return null;
    try {
      const structured = handlers[name](args ?? {});
      return { content: [{ type: "text", text: JSON.stringify(structured) }], structuredContent: structured, isError: false };
    } catch (error) {
      if (!(error instanceof ArgumentError)) throw error;
      return { content: [{ type: "text", text: `Invalid arguments: ${error.message}` }], isError: true };
    }
  };
}
