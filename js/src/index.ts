/**
 * kaayezi-phone : le moteur de Kaayezi, hors ligne. Une saisie et des
 * versions publiées du référentiel entrent, la réponse de
 * `POST /v1/numbers/lookup` sort, avec les mêmes clés dans le même ordre.
 *
 * Son comportement est celui que fixent les jeux de conformité du dépôt
 * (conformite/) : tout écart avec eux est un bogue. Aucun pays dans ce code : tout vient des exports chargés. Aucune
 * entrée-sortie, aucun journal : le numéro ne fait que passer.
 *
 * Ce fichier n'utilise que la syntaxe effaçable de TypeScript : Node le lit
 * tel quel pour les tests, tsc le compile en ESM avec ses types.
 */

import { manifest, documents } from "../donnees/index.js";

export type Reason =
  | "EMPTY_INPUT" | "INVALID_CHARACTERS" | "COUNTRY_REQUIRED" | "COUNTRY_UNKNOWN"
  | "UNEXPECTED_LEADING_ZERO" | "SHORT_CODE" | "LEGACY_FORMAT" | "NUMBER_TOO_SHORT"
  | "NUMBER_TOO_LONG" | "INVALID_LENGTH" | "RANGE_UNKNOWN" | "RANGE_UNASSIGNED";

export type Warning =
  | "COUNTRY_FROM_CALLING_CODE" | "TRUNK_PREFIX_IN_INTERNATIONAL" | "RANGE_NOT_IN_REGULATOR_PLAN"
  | "SOURCES_DISAGREE" | "OPERATOR_TROUBLED" | "OPERATOR_CLOSED" | "OPERATOR_ABSORBED";

/** Un export publié (format 1), tel que le sert `GET /v1/versions/{label}`. */
export interface ExportDocument {
  format: number;
  country: string;
  version: string;
  origin?: string;
  published_at?: string;
  license?: string;
  rules: {
    calling_code: string;
    national_lengths: number[];
    trunk_prefix: string | null;
    international_prefixes: string[];
    display_groups?: Record<string, number[]>;
    legacy?: { length: number; until?: string | null; prepend: { starts_with: string[]; add: string }[] }[];
    short_codes?: string[];
  };
  operators?: Record<string, { name: string; state: string; absorbed_by?: string | null; momo_rail?: string | null }>;
  ranges: Record<string, {
    type: string; operator?: string | null; confidence: string; sources?: string[];
    lengths?: number[] | null; note?: Record<string, string>;
  }>;
}

/** La réponse : toutes les clés, toujours, dans cet ordre ; null quand on ne sait pas. */
export interface LookupResult {
  input: string;
  valid: boolean;
  reason: Reason | null;
  country: string | null;
  flag: string | null;
  e164: string | null;
  national: string | null;
  display: string | null;
  type: string | null;
  range: { prefix: string; confidence: string; sources: string[] } | null;
  operator: { code: string; name: string; state: string; basis: "prefix" } | null;
  mobile_money: { rail: string; basis: "prefix" } | null;
  /** Toujours null hors ligne : seule une vérification réseau sait, jamais false par défaut. */
  ported: null;
  suggestion: string | null;
  warnings: Warning[];
  referential_version: string | null;
}

/** Ce que le paquet embarque, pays par pays. */
export interface EmbeddedVersion {
  country: string;
  version: string;
  sha256: string;
  published_at: string;
  /** "publication", ou "seed" : la graine compilée, embarquée en préversion (0.x) seulement. */
  origin: string;
}

/** Un export qui ne respecte pas le format 1 : rien n'est chargé. */
export class InvalidExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidExportError";
  }
}

const RANGE_TYPES = ["mobile", "fixed_line", "special"];
const CONFIDENCES = ["assigned", "observed", "regulator_only", "contested", "unassigned"];
const SOURCES = ["network", "operator", "regulator", "field", "public_database", "user_report"];
const OPERATOR_STATES = ["active", "troubled", "closed", "absorbed"];
const STATE_WARNINGS: Record<string, Warning> = {
  troubled: "OPERATOR_TROUBLED", closed: "OPERATOR_CLOSED", absorbed: "OPERATOR_ABSORBED",
};

interface Range {
  prefix: string;
  type: string;
  operator: string | null;
  confidence: string;
  sources: string[];
  lengths: number[] | null;
}

interface Operator {
  code: string;
  name: string;
  state: string;
  absorbedBy: string | null;
  momoRail: string | null;
}

const isDigits = (v: unknown): v is string => typeof v === "string" && /^[0-9]+$/.test(v);
const isPositiveInts = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length > 0 && v.every((n) => Number.isInteger(n) && n > 0);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const asciiUpper = (s: string): string => s.replace(/[a-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 32));

class CountryExport {
  readonly country: string;
  readonly version: string;
  readonly callingCode: string;
  readonly lengths: number[];
  readonly trunkPrefix: string | null;
  readonly internationalPrefixes: string[];
  readonly displayGroups: Map<number, number[]>;
  readonly legacy: { length: number; prepend: { startsWith: string[]; add: string }[] }[];
  readonly shortCodes: string[];
  readonly operators: Map<string, Operator>;
  readonly ranges: Map<string, Range>;
  readonly longestPrefix: number;

  constructor(d: ExportDocument) {
    if (!isObject(d)) throw new InvalidExportError("Export: the document is not a JSON object.");
    const country = typeof d.country === "string" ? d.country : "?";
    const require = (ok: boolean, path: string, problem: string): void => {
      if (!ok) throw new InvalidExportError(`Export ${country}: ${path} ${problem}.`);
    };

    require(d.format === 1, "format", "must be 1");
    require(/^[A-Z]{2}$/.test(country), "country", "must be a two-letter ISO code");
    require(typeof d.version === "string" && d.version !== "", "version", "is required");

    const r = d.rules;
    require(isObject(r) , "rules", "is required");
    require(typeof r.calling_code === "string" && /^[1-9][0-9]{0,2}$/.test(r.calling_code), "rules.calling_code", "must be 1 to 3 digits");
    require(isPositiveInts(r.national_lengths), "rules.national_lengths", "must be a list of positive integers");
    const lengths = [...new Set(r.national_lengths)].sort((a, b) => a - b);

    const trunk = r.trunk_prefix ?? null;
    require(trunk === null || isDigits(trunk), "rules.trunk_prefix", "must be null or digits");

    const international = r.international_prefixes;
    require(Array.isArray(international) && international.length > 0 && international.every(isDigits),
      "rules.international_prefixes", "must be a list of digit prefixes");
    // Le plus long d'abord (tri stable) : 010 ne doit pas se lire 0 suivi de 10.
    const internationalPrefixes = [...international].sort((a, b) => b.length - a.length);

    const displayGroups = new Map<number, number[]>();
    for (const [length, split] of Object.entries(r.display_groups ?? {})) {
      require(isPositiveInts(split) && split.reduce((a, b) => a + b, 0) === Number.parseInt(length, 10),
        `rules.display_groups.${length}`, "must split exactly this length");
      displayGroups.set(Number.parseInt(length, 10), split);
    }

    const legacy: CountryExport["legacy"] = [];
    (r.legacy ?? []).forEach((rule, i) => {
      require(Number.isInteger(rule?.length) && rule.length > 0 && !lengths.includes(rule.length),
        `rules.legacy.${i}.length`, "must be a length that is no longer allowed");
      const prepend: { startsWith: string[]; add: string }[] = [];
      (rule.prepend ?? []).forEach((add, j) => {
        require(Array.isArray(add?.starts_with) && add.starts_with.every(isDigits) && isDigits(add.add),
          `rules.legacy.${i}.prepend.${j}`, "must give starts_with (a list) and add (digits)");
        prepend.push({ startsWith: [...add.starts_with], add: add.add });
      });
      require(prepend.length > 0, `rules.legacy.${i}.prepend`, "is empty");
      legacy.push({ length: rule.length, prepend });
    });

    const shortCodes = r.short_codes ?? [];
    require(Array.isArray(shortCodes) && shortCodes.every((m) => typeof m === "string" && /^[0-9XYZ]+$/.test(m)),
      "rules.short_codes", "must be a list of patterns (digits, X, Y, Z)");

    const operators = new Map<string, Operator>();
    for (const [code, o] of Object.entries(d.operators ?? {})) {
      require(typeof o?.name === "string", `operators.${code}.name`, "is required");
      require(OPERATOR_STATES.includes(o.state), `operators.${code}.state`, "is unknown");
      operators.set(code, { code, name: o.name, state: o.state, absorbedBy: o.absorbed_by ?? null, momoRail: o.momo_rail ?? null });
    }
    for (const o of operators.values()) {
      require(o.absorbedBy === null || operators.has(o.absorbedBy), `operators.${o.code}.absorbed_by`, "names a missing operator");
    }

    const ranges = new Map<string, Range>();
    let longest = 0;
    require(isObject(d.ranges) && Object.keys(d.ranges).length > 0, "ranges", "is required");
    for (const [prefix, p] of Object.entries(d.ranges)) {
      const path = `ranges.${prefix}`;
      require(isDigits(prefix), path, "is not a digit prefix");
      require(RANGE_TYPES.includes(p?.type), `${path}.type`, "is unknown");
      require(CONFIDENCES.includes(p.confidence), `${path}.confidence`, "is unknown");
      const op = p.operator ?? null;
      require(op === null || operators.has(op), `${path}.operator`, "names a missing operator");
      const sources = p.sources ?? [];
      require(Array.isArray(sources) && sources.every((s) => SOURCES.includes(s)), `${path}.sources`, "contains an unknown kind");
      const rangeLengths = p.lengths ?? null;
      require(rangeLengths === null || (isPositiveInts(rangeLengths) && rangeLengths.every((l) => lengths.includes(l))),
        `${path}.lengths`, "must be a subset of the country lengths");
      ranges.set(prefix, { prefix, type: p.type, operator: op, confidence: p.confidence, sources: [...sources], lengths: rangeLengths });
      longest = Math.max(longest, prefix.length);
    }

    this.country = country;
    this.version = d.version;
    this.callingCode = r.calling_code;
    this.lengths = lengths;
    this.trunkPrefix = trunk;
    this.internationalPrefixes = internationalPrefixes;
    this.displayGroups = displayGroups;
    this.legacy = legacy;
    this.shortCodes = [...shortCodes];
    this.operators = operators;
    this.ranges = ranges;
    this.longestPrefix = longest;
  }

  /** La plage du plus long préfixe qui commence le numéro national. */
  rangeFor(national: string): Range | null {
    for (let n = Math.min(this.longestPrefix, national.length); n > 0; n--) {
      const range = this.ranges.get(national.slice(0, n));
      if (range) return range;
    }
    return null;
  }

  allows(length: number): boolean {
    return this.lengths.includes(length);
  }

  isShortCode(digits: string): boolean {
    return this.shortCodes.some((pattern) => pattern.length === digits.length
      && [...pattern].every((c, i) => ("XYZ".includes(c) ? /[0-9]/.test(digits[i]) : c === digits[i])));
  }

  /** La forme moderne d'un ancien format, ou null. Une suggestion, jamais une correction. */
  legacySuggestion(digits: string): string | null {
    for (const rule of this.legacy) {
      if (rule.length !== digits.length) continue;
      for (const add of rule.prepend) {
        if (add.startsWith.length === 0 || add.startsWith.some((s) => digits.startsWith(s))) return add.add + digits;
      }
    }
    return null;
  }

  e164(national: string): string {
    return `+${this.callingCode}${national}`;
  }

  /** « +990 70 00 00 00 » : l'indicatif, puis les groupes de la longueur, sinon d'un bloc. */
  display(national: string): string {
    const parts: string[] = [];
    let start = 0;
    for (const size of this.displayGroups.get(national.length) ?? [national.length]) {
      parts.push(national.slice(start, start + size));
      start += size;
    }
    return `+${this.callingCode} ${parts.join(" ")}`;
  }
}

// Les caractères que retire trim() de PHP, ni plus ni moins.
const TRIMMED = " \t\n\r\0\x0B";
// Les caractères permis, comme /^\+?[\d\s\-.()\/]+$/u en PHP (PCRE en mode Unicode) :
// \d vaut tout chiffre décimal Unicode ; \s les blancs ASCII, tout séparateur Unicode,
// et U+0085 et U+180E, que PCRE compte aussi (relevé point par point, PCRE 10.44 et 10.46).
const ALLOWED = /^\+?[\p{Nd}\t\n\v\f\r\u0085\u180E\p{Z}\-.()/]+$/u;

function trimPhp(s: string): string {
  let start = 0;
  let end = s.length;
  while (start < end && TRIMMED.includes(s[start])) start++;
  while (end > start && TRIMMED.includes(s[end - 1])) end--;
  return s.slice(start, end);
}

function flag(iso2: string): string | null {
  if (!/^[A-Z]{2}$/.test(iso2)) return null;
  return String.fromCodePoint(0x1f1e6 + iso2.charCodeAt(0) - 65, 0x1f1e6 + iso2.charCodeAt(1) - 65);
}

function removable(e: CountryExport, digits: string, start: string | null): boolean {
  return start !== null
    && digits.startsWith(start)
    && e.allows(digits.length - start.length)
    && !e.allows(digits.length);
}

function result(
  input: string,
  reason: Reason | null,
  e: CountryExport | null = null,
  national: string | null = null,
  type: string | null = null,
  range: Range | null = null,
  suggestion: string | null = null,
  warnings: Warning[] = [],
): LookupResult {
  const valid = reason === null;
  const operator = range?.operator != null && e ? e.operators.get(range.operator) ?? null : null;
  return {
    input,
    valid,
    reason,
    country: e?.country ?? null,
    flag: e ? flag(e.country) : null,
    e164: valid && e ? e.e164(national ?? "") : null,
    national,
    display: valid && e ? e.display(national ?? "") : null,
    type,
    range: range ? { prefix: range.prefix, confidence: range.confidence, sources: [...range.sources] } : null,
    operator: operator ? { code: operator.code, name: operator.name, state: operator.state, basis: "prefix" } : null,
    mobile_money: valid && type === "mobile" && operator?.momoRail != null ? { rail: operator.momoRail, basis: "prefix" } : null,
    ported: null,
    suggestion,
    warnings,
    referential_version: e?.version ?? null,
  };
}

/** Des versions publiées du référentiel, une par pays, et la recherche dans celles-ci. */
export class Referential {
  readonly #byCountry = new Map<string, CountryExport>();
  readonly #byCallingCode = new Map<string, CountryExport>();

  /** @param exports les exports, objets ou texte JSON, une version par pays */
  constructor(exports: Iterable<ExportDocument | string>) {
    for (const document of exports) {
      let parsed: ExportDocument;
      try {
        parsed = typeof document === "string" ? JSON.parse(document) : document;
      } catch (error) {
        throw new InvalidExportError(`Export: not valid JSON (${(error as Error).message}).`);
      }
      const e = new CountryExport(parsed);
      if (this.#byCountry.has(e.country)) throw new InvalidExportError(`Two exports for ${e.country}: one per country.`);
      const other = this.#byCallingCode.get(e.callingCode);
      // Le format 1 ne sait pas départager deux pays d'un même indicatif.
      if (other) throw new InvalidExportError(`Calling code ${e.callingCode} is shared by ${e.country} and ${other.country}.`);
      this.#byCountry.set(e.country, e);
      this.#byCallingCode.set(e.callingCode, e);
    }
  }

  /** Les pays chargés. */
  countries(): string[] {
    return [...this.#byCountry.keys()];
  }

  /**
   * La réponse pour une saisie, avec les clés de `POST /v1/numbers/lookup`.
   * @param country le pays d'une saisie nationale (ISO, deux lettres)
   */
  lookup(number: string, country: string | null = null): LookupResult {
    const raw = trimPhp(number);
    if (raw === "") return result(number, "EMPTY_INPUT");
    if (!ALLOWED.test(raw)) return result(number, "INVALID_CHARACTERS");
    let digits = raw.replace(/[^0-9]/g, "");
    if (digits === "") return result(number, "EMPTY_INPUT");

    let context: CountryExport | null = null;
    if (country !== null && country !== undefined) {
      context = this.#byCountry.get(asciiUpper(country)) ?? null;
      if (context === null) return result(number, "COUNTRY_UNKNOWN");
    }

    let international = raw.startsWith("+");
    if (!international && context !== null) {
      for (const prefix of context.internationalPrefixes) {
        if (digits.startsWith(prefix)) {
          international = true;
          digits = digits.slice(prefix.length);
          break;
        }
      }
    }

    const warnings: Warning[] = [];
    let e: CountryExport;
    if (international) {
      const found = this.#byCallingCodeOf(digits);
      if (found === null) return result(number, "COUNTRY_UNKNOWN");
      e = found;
      if (context !== null && context !== e) warnings.push("COUNTRY_FROM_CALLING_CODE");
      digits = digits.slice(e.callingCode.length);
      if (removable(e, digits, e.trunkPrefix)) {
        digits = digits.slice((e.trunkPrefix ?? "").length);
        warnings.push("TRUNK_PREFIX_IN_INTERNATIONAL");
      }
    } else if (context === null) {
      return result(number, "COUNTRY_REQUIRED");
    } else {
      e = context;
      if (removable(e, digits, e.callingCode)) {
        // L'indicatif tapé sans « + » : retiré seulement si le reste a encore une longueur nationale.
        digits = digits.slice(e.callingCode.length);
      } else if (e.trunkPrefix !== null && digits.startsWith(e.trunkPrefix) && e.allows(digits.length - e.trunkPrefix.length)) {
        digits = digits.slice(e.trunkPrefix.length);
      } else if (e.trunkPrefix === null && digits.startsWith("0") && e.allows(digits.length - 1) && !e.allows(digits.length)) {
        // Le réflexe d'un autre pays : un 0 devant. On le dit, on ne corrige pas.
        return result(number, "UNEXPECTED_LEADING_ZERO", e, null, null, null, e.e164(digits.slice(1)));
      }
    }

    return this.#classify(number, e, digits, warnings);
  }

  #classify(input: string, e: CountryExport, national: string, warnings: Warning[]): LookupResult {
    const length = national.length;
    const fail = (reason: Reason, range: Range | null = null, suggestion: string | null = null, type: string | null = null): LookupResult =>
      result(input, reason, e, national, type, range, suggestion, warnings);
    const min = e.lengths[0];
    const max = e.lengths[e.lengths.length - 1];

    if (length < min && e.isShortCode(national)) return fail("SHORT_CODE", null, null, "short_code");
    const suggestion = e.legacySuggestion(national);
    if (suggestion !== null) return fail("LEGACY_FORMAT", null, e.e164(suggestion));
    if (length < min) return fail("NUMBER_TOO_SHORT");
    if (length > max) return fail("NUMBER_TOO_LONG");
    if (!e.allows(length)) return fail("INVALID_LENGTH");

    const range = e.rangeFor(national);
    if (range === null) return fail("RANGE_UNKNOWN");
    if (range.lengths !== null && !range.lengths.includes(length)) return fail("INVALID_LENGTH", range, null, range.type);
    if (range.confidence === "unassigned") return fail("RANGE_UNASSIGNED", range, null, range.type);

    if (range.confidence === "observed") warnings.push("RANGE_NOT_IN_REGULATOR_PLAN");
    else if (range.confidence === "contested") warnings.push("SOURCES_DISAGREE");
    const state = range.operator !== null ? e.operators.get(range.operator)?.state ?? "active" : "active";
    const stateWarning = STATE_WARNINGS[state];
    if (stateWarning) warnings.push(stateWarning);

    return result(input, null, e, national, range.type, range, null, warnings);
  }

  /** Le pays dont l'indicatif est le plus long début des chiffres (1 à 3). */
  #byCallingCodeOf(digits: string): CountryExport | null {
    for (let n = 3; n > 0; n--) {
      const e = this.#byCallingCode.get(digits.slice(0, n));
      if (e) return e;
    }
    return null;
  }
}

let embeddedReferential: Referential | null = null;

/** Les versions embarquées dans le paquet, chargées une fois. */
export function embedded(): Referential {
  embeddedReferential ??= new Referential(documents as ExportDocument[]);
  return embeddedReferential;
}

/** Ce que le paquet embarque : pays, version, empreinte SHA-256 du fichier, date et origine. */
export function embeddedVersions(): EmbeddedVersion[] {
  return manifest.exports.map(({ country, version, sha256, published_at, origin }) =>
    ({ country, version, sha256, published_at, origin }));
}

/** Chercher dans les versions embarquées. */
export function lookup(number: string, country: string | null = null): LookupResult {
  return embedded().lookup(number, country);
}
