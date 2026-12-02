/**
 * Ce que veut dire chaque code d'une réponse : le contenu de l'outil
 * `explain_result`. Les mêmes sens que les tables du `llms.txt` de
 * @kaayezi/phone ; un test vérifie que chaque code du moteur est ici.
 *
 * Aucun pays dans ce fichier : il décrit les codes, jamais une donnée.
 */

/** @typedef {{ code: string, kind: string, en: string, fr: string }} Entry */

/** @type {Entry[]} */
export const CATALOGUE = [
  // Les champs dont le sens ne se devine pas.
  { code: "ported", kind: "field",
    en: "Always null in this server. null means unknown, never \"not ported\": only a network check knows whether a number moved to another operator, and this server makes none. Never present a null ported as \"not ported\".",
    fr: "Toujours null ici. null veut dire « on ne sait pas », jamais « non porté » : seule une vérification réseau sait si un numéro a changé d'opérateur, et ce serveur n'en fait aucune." },
  { code: "basis", kind: "field",
    en: "How operator and mobile_money were deduced. \"prefix\": from the range the number belongs to, not from the network. A ported number keeps its original operator here.",
    fr: "Comment operator et mobile_money sont déduits. « prefix » : de la plage du numéro, pas du réseau. Un numéro porté garde ici son opérateur d'origine." },
  { code: "confidence", kind: "field",
    en: "range.confidence: how far the referential trusts that this range belongs to this operator, from its dated evidence. Check it before relying on operator or mobile_money.",
    fr: "range.confidence : ce que vaut l'attribution de la plage, d'après ses preuves datées. À lire avant de se fier à operator ou à mobile_money." },
  { code: "sources", kind: "field",
    en: "range.sources: the kinds of evidence behind the range (network, operator, regulator, field, public_database, user_report).",
    fr: "range.sources : les sortes de preuves de la plage." },
  { code: "suggestion", kind: "field",
    en: "A proposed corrected input (legacy length, unexpected leading 0). Show it to the user and ask; never replace their input with it silently.",
    fr: "Une saisie corrigée proposée. La montrer et demander ; ne jamais remplacer la saisie en silence." },
  { code: "referential_version", kind: "field",
    en: "The published referential version that answered. Quote it with the answer; list_countries gives its publication date and SHA-256.",
    fr: "La version publiée du référentiel qui a répondu. La citer avec la réponse ; list_countries donne sa date et son empreinte." },
  { code: "valid", kind: "field",
    en: "true: allowed characters and length, in a known range that is not unassigned. It does not mean the line exists or is active: only a network check knows that.",
    fr: "true : caractères et longueur permis, dans une plage connue et attribuée. Cela ne dit pas que la ligne existe ou est active." },

  // reason : pourquoi un numéro n'est pas valide.
  { code: "EMPTY_INPUT", kind: "reason", en: "Nothing to read.", fr: "Rien à lire." },
  { code: "INVALID_CHARACTERS", kind: "reason",
    en: "Anything but digits, spaces, - . ( ) / and a leading +.",
    fr: "Autre chose que des chiffres, espaces, - . ( ) / et un + en tête." },
  { code: "COUNTRY_REQUIRED", kind: "reason",
    en: "A national input without a country: pass country, or an input starting with +.",
    fr: "Saisie nationale sans pays : donner country, ou une saisie qui commence par +." },
  { code: "COUNTRY_UNKNOWN", kind: "reason",
    en: "The country or calling code is not in the loaded data. Call list_countries; do not answer from memory instead.",
    fr: "Pays ou indicatif absent des données chargées. Appeler list_countries ; ne pas répondre de mémoire à la place." },
  { code: "UNEXPECTED_LEADING_ZERO", kind: "reason",
    en: "A leading 0 in a country without trunk prefix; see suggestion.",
    fr: "Un 0 devant, dans un pays sans préfixe national ; voir suggestion." },
  { code: "SHORT_CODE", kind: "reason", en: "A short code (type is short_code).", fr: "Numéro court (type vaut short_code)." },
  { code: "LEGACY_FORMAT", kind: "reason", en: "A legacy length; see suggestion.", fr: "Ancienne longueur ; voir suggestion." },
  { code: "NUMBER_TOO_SHORT", kind: "reason", en: "Too short.", fr: "Trop court." },
  { code: "NUMBER_TOO_LONG", kind: "reason", en: "Too long.", fr: "Trop long." },
  { code: "INVALID_LENGTH", kind: "reason",
    en: "Length not allowed for the country or the range.", fr: "Longueur hors de celles du pays ou de la plage." },
  { code: "RANGE_UNKNOWN", kind: "reason", en: "No known range starts this number.", fr: "Aucune plage connue ne commence ce numéro." },
  { code: "RANGE_UNASSIGNED", kind: "reason",
    en: "The range exists and is not assigned.", fr: "La plage existe et n'est pas attribuée." },

  // warnings : remarques sur un numéro valide.
  { code: "COUNTRY_FROM_CALLING_CODE", kind: "warning",
    en: "The given country contradicts the calling code; the calling code wins.",
    fr: "Le pays donné contredit l'indicatif ; l'indicatif l'emporte." },
  { code: "TRUNK_PREFIX_IN_INTERNATIONAL", kind: "warning",
    en: "A trunk prefix after the calling code, removed.", fr: "Préfixe national après l'indicatif, retiré." },
  { code: "RANGE_NOT_IN_REGULATOR_PLAN", kind: "warning",
    en: "The range is seen in use but absent from the regulator's plan.", fr: "Plage vue en service, absente du plan du régulateur." },
  { code: "SOURCES_DISAGREE", kind: "warning",
    en: "The range's sources disagree: do not rely on operator.", fr: "Les sources de la plage se contredisent : ne pas se fier à operator." },
  { code: "OPERATOR_TROUBLED", kind: "warning", en: "The operator is in difficulty.", fr: "Opérateur en difficulté." },
  { code: "OPERATOR_CLOSED", kind: "warning", en: "The operator is closed.", fr: "Opérateur fermé." },
  { code: "OPERATOR_ABSORBED", kind: "warning", en: "The operator was absorbed by another.", fr: "Opérateur absorbé par un autre." },

  // range.confidence : la règle de confiance du référentiel.
  { code: "assigned", kind: "confidence",
    en: "The regulator assigns it, and network, operator or field evidence confirms it.",
    fr: "Le régulateur l'attribue, et une preuve du réseau, de l'opérateur ou du terrain le confirme." },
  { code: "observed", kind: "confidence",
    en: "Seen in use (network or field); the regulator says nothing.", fr: "Vue en service (réseau ou terrain), le régulateur ne dit rien." },
  { code: "regulator_only", kind: "confidence",
    en: "Only the regulator's plan mentions it: no evidence of use yet. The operator is plausible, not confirmed.",
    fr: "Seul le plan du régulateur en parle : aucune preuve d'usage encore. L'opérateur est plausible, pas confirmé." },
  { code: "contested", kind: "confidence",
    en: "Two valid pieces of evidence disagree.", fr: "Deux preuves valides se contredisent." },
  { code: "unassigned", kind: "confidence",
    en: "No known use; the regulator lists it as available.", fr: "Aucun usage connu, le régulateur la dit disponible." },

  // operator.state
  { code: "active", kind: "operator_state", en: "The operator is active.", fr: "Opérateur actif." },
  { code: "troubled", kind: "operator_state", en: "The operator is in difficulty.", fr: "Opérateur en difficulté." },
  { code: "closed", kind: "operator_state", en: "The operator is closed.", fr: "Opérateur fermé." },
  { code: "absorbed", kind: "operator_state", en: "The operator was absorbed by another.", fr: "Opérateur absorbé." },

  // type
  { code: "mobile", kind: "type", en: "A mobile range.", fr: "Plage mobile." },
  { code: "fixed_line", kind: "type", en: "A fixed-line range.", fr: "Plage fixe." },
  { code: "special", kind: "type", en: "A special-service range.", fr: "Plage de services spéciaux." },
  { code: "short_code", kind: "type", en: "A short code.", fr: "Numéro court." },

  // range.sources
  { code: "network", kind: "source", en: "A network check.", fr: "Une vérification réseau." },
  { code: "operator", kind: "source", en: "The operator itself.", fr: "L'opérateur lui-même." },
  { code: "regulator", kind: "source", en: "The regulator's numbering plan.", fr: "Le plan de numérotation du régulateur." },
  { code: "field", kind: "source",
    en: "Field evidence: a real line whose holder showed the SIM or the operator's menu.",
    fr: "Preuve de terrain : une ligne réelle dont le titulaire a montré la SIM ou le menu de l'opérateur." },
  { code: "public_database", kind: "source", en: "A public database.", fr: "Une base publique." },
  { code: "user_report", kind: "source", en: "A user report, reviewed.", fr: "Un signalement, relu." },
];

/** Les codes d'un genre, dans l'ordre du catalogue. */
export const codesOf = (kind) => CATALOGUE.filter((e) => e.kind === kind).map((e) => e.code);
