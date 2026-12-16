//! # kaayezi-phone
//!
//! Valider, normaliser et classer un numéro de téléphone hors ligne : type,
//! opérateur, rail Mobile Money, confiance de la plage. · Validate,
//! normalize and classify a phone number offline: type, operator, Mobile
//! Money rail, range confidence.
//!
//! Une saisie et des versions publiées du référentiel entrent, la réponse de
//! `POST /v1/numbers/lookup` sort, avec les mêmes clés dans le même ordre
//! ([`LookupResult::to_json`]). Son comportement est celui que fixent les
//! jeux de conformité du dépôt (`conformite/`) : tout écart avec eux est un
//! bogue.
//!
//! Aucun pays dans ce code : tout vient des exports chargés. Aucune
//! entrée-sortie pendant une recherche, aucun journal : le numéro ne fait
//! que passer. Bibliothèque standard seulement, aucun `unsafe`.
//!
//! ```
//! use kaayezi_phone::{Reason, Referential};
//!
//! // Un export publié (format 1), ici celui d'un pays fictif.
//! let export = r#"{"format": 1, "country": "XA", "version": "XA 2026.11.1",
//!   "rules": {"calling_code": "990", "national_lengths": [8], "trunk_prefix": null,
//!             "international_prefixes": ["00"], "display_groups": {"8": [2, 2, 2, 2]}},
//!   "operators": {"alpha": {"name": "Alpha Mobile", "state": "active", "momo_rail": "ALPHA_MONEY_XA"}},
//!   "ranges": {"7": {"type": "mobile", "operator": "alpha", "confidence": "assigned", "sources": ["regulator", "field"]}}}"#;
//! let referential = Referential::from_json([export]).unwrap();
//! let answer = referential.lookup("70 00 00 00", Some("XA"));
//! if answer.valid {
//!     assert_eq!(answer.e164.as_deref(), Some("+99070000000"));
//! } else if answer.reason == Some(Reason::LegacyFormat) {
//!     // answer.suggestion : à proposer, jamais à appliquer d'office.
//! }
//! assert_eq!(answer.ported, None); // inconnu hors ligne, jamais « non porté »
//! ```

#![forbid(unsafe_code)]
#![warn(missing_docs)]

// Écrit par outils/embarquer.py, tel quel.
#[rustfmt::skip]
#[path = "../donnees/embarque.rs"]
mod donnees;
mod json;
mod unicode;

use std::collections::HashMap;
use std::error::Error;
use std::fmt;
use std::path::Path;
use std::sync::OnceLock;

use json::Value;

macro_rules! codes {
    ($(#[$doc:meta])* $name:ident { $($(#[$vdoc:meta])* $variant:ident = $code:literal,)+ }) => {
        $(#[$doc])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
        #[non_exhaustive]
        pub enum $name {
            $($(#[$vdoc])* $variant,)+
        }

        impl $name {
            /// Le code stable, jamais traduit. · The stable code, never translated.
            pub fn as_str(self) -> &'static str {
                match self {
                    $(Self::$variant => $code,)+
                }
            }

            #[allow(dead_code)]
            fn parse(code: &str) -> Option<Self> {
                match code {
                    $($code => Some(Self::$variant),)+
                    _ => None,
                }
            }
        }

        impl fmt::Display for $name {
            fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                f.write_str(self.as_str())
            }
        }
    };
}

codes! {
    /// Pourquoi un numéro n'est pas valide. · Why a number is not valid.
    Reason {
        /// Rien à lire. · Nothing to read.
        EmptyInput = "EMPTY_INPUT",
        /// Autre chose que des chiffres, espaces, `-` `.` `(` `)` `/` et un `+` en tête.
        InvalidCharacters = "INVALID_CHARACTERS",
        /// Saisie nationale sans pays. · National input without a country.
        CountryRequired = "COUNTRY_REQUIRED",
        /// Pays ou indicatif absent des données chargées. · Country or calling code not loaded.
        CountryUnknown = "COUNTRY_UNKNOWN",
        /// Un 0 devant, dans un pays sans préfixe national ; voir `suggestion`.
        UnexpectedLeadingZero = "UNEXPECTED_LEADING_ZERO",
        /// Numéro court (`type` vaut `short_code`). · Short code.
        ShortCode = "SHORT_CODE",
        /// Ancienne longueur ; voir `suggestion`. · Legacy length; see `suggestion`.
        LegacyFormat = "LEGACY_FORMAT",
        /// Trop court. · Too short.
        NumberTooShort = "NUMBER_TOO_SHORT",
        /// Trop long. · Too long.
        NumberTooLong = "NUMBER_TOO_LONG",
        /// Longueur hors de celles du pays ou de la plage. · Length not allowed.
        InvalidLength = "INVALID_LENGTH",
        /// Aucune plage connue ne commence ce numéro. · No known range starts this number.
        RangeUnknown = "RANGE_UNKNOWN",
        /// La plage existe et n'est pas attribuée. · The range is not assigned.
        RangeUnassigned = "RANGE_UNASSIGNED",
    }
}

codes! {
    /// Une remarque sur un numéro. · A remark on a number.
    Warning {
        /// Le pays donné contredit l'indicatif ; l'indicatif l'emporte.
        CountryFromCallingCode = "COUNTRY_FROM_CALLING_CODE",
        /// Préfixe national après l'indicatif, retiré.
        TrunkPrefixInInternational = "TRUNK_PREFIX_IN_INTERNATIONAL",
        /// Plage vue en service, absente du plan du régulateur.
        RangeNotInRegulatorPlan = "RANGE_NOT_IN_REGULATOR_PLAN",
        /// Les sources de la plage se contredisent.
        SourcesDisagree = "SOURCES_DISAGREE",
        /// Opérateur en difficulté.
        OperatorTroubled = "OPERATOR_TROUBLED",
        /// Opérateur fermé.
        OperatorClosed = "OPERATOR_CLOSED",
        /// Opérateur absorbé par un autre.
        OperatorAbsorbed = "OPERATOR_ABSORBED",
    }
}

codes! {
    /// Le type du numéro (clé `type`). · The number type (key `type`).
    NumberType {
        /// Mobile.
        Mobile = "mobile",
        /// Fixe. · Fixed line.
        FixedLine = "fixed_line",
        /// Numéro spécial. · Special number.
        Special = "special",
        /// Numéro court. · Short code.
        ShortCode = "short_code",
    }
}

codes! {
    /// Ce que vaut l'attribution d'une plage. · How far a range is confirmed.
    Confidence {
        /// Le régulateur l'attribue, et une preuve du réseau, de l'opérateur ou du terrain le confirme.
        Assigned = "assigned",
        /// Vue en service (réseau ou terrain), le régulateur ne dit rien.
        Observed = "observed",
        /// Seul le plan du régulateur en parle.
        RegulatorOnly = "regulator_only",
        /// Deux preuves valides se contredisent.
        Contested = "contested",
        /// Aucun usage connu, le régulateur la dit disponible.
        Unassigned = "unassigned",
    }
}

codes! {
    /// Une espèce de preuve. · A kind of evidence.
    Source {
        /// Le réseau. · The network.
        Network = "network",
        /// L'opérateur. · The operator.
        Operator = "operator",
        /// Le régulateur. · The regulator.
        Regulator = "regulator",
        /// Le terrain. · The field.
        Field = "field",
        /// Une base publique. · A public database.
        PublicDatabase = "public_database",
        /// Un signalement. · A user report.
        UserReport = "user_report",
    }
}

codes! {
    /// L'état d'un opérateur. · An operator's state.
    OperatorState {
        /// En activité. · Active.
        Active = "active",
        /// En difficulté. · In difficulty.
        Troubled = "troubled",
        /// Fermé. · Closed.
        Closed = "closed",
        /// Absorbé par un autre. · Absorbed by another.
        Absorbed = "absorbed",
    }
}

codes! {
    /// D'où vient une déduction. · What a deduction rests on.
    Basis {
        /// Le préfixe du numéro. · The number prefix.
        Prefix = "prefix",
    }
}

/// La plage qui a répondu. · The range that answered.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct RangeInfo {
    /// Le préfixe national de la plage.
    pub prefix: String,
    /// Ce que vaut son attribution.
    pub confidence: Confidence,
    /// Les espèces de preuves.
    pub sources: Vec<Source>,
}

/// L'opérateur déduit du préfixe. · The operator deduced from the prefix.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct OperatorInfo {
    /// Son code dans le référentiel.
    pub code: String,
    /// Son nom.
    pub name: String,
    /// Son état.
    pub state: OperatorState,
    /// Toujours [`Basis::Prefix`] hors ligne : un numéro porté garde ici son opérateur d'origine.
    pub basis: Basis,
}

/// Le rail Mobile Money déduit du préfixe. · The Mobile Money rail deduced from the prefix.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct MobileMoney {
    /// Le code du rail.
    pub rail: String,
    /// Toujours [`Basis::Prefix`] hors ligne.
    pub basis: Basis,
}

/// La réponse : les clés de `POST /v1/numbers/lookup`, `None` quand on ne sait pas.
/// · The answer: the keys of `POST /v1/numbers/lookup`, `None` when unknown.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct LookupResult {
    /// La saisie, inchangée.
    pub input: String,
    /// Caractères permis, longueur permise, dans une plage connue qui n'est pas `unassigned`.
    pub valid: bool,
    /// Pourquoi ce n'est pas valide ; `None` si et seulement si `valid`.
    pub reason: Option<Reason>,
    /// ISO 3166-1 alpha-2.
    pub country: Option<String>,
    /// Le drapeau en émoji, calculé depuis `country`.
    pub flag: Option<String>,
    /// `+<indicatif><numéro national>`, seulement si valide.
    pub e164: Option<String>,
    /// Les chiffres nationaux, dès qu'ils sont isolés (une chaîne vide est une réponse).
    pub national: Option<String>,
    /// Le format d'affichage international, seulement si valide.
    pub display: Option<String>,
    /// Le type du numéro.
    pub r#type: Option<NumberType>,
    /// La plage qui a répondu.
    pub range: Option<RangeInfo>,
    /// L'opérateur, déduit du préfixe.
    pub operator: Option<OperatorInfo>,
    /// Le rail Mobile Money, déduit du préfixe.
    pub mobile_money: Option<MobileMoney>,
    /// Toujours `None` hors ligne : « on ne sait pas », jamais « non porté ».
    pub ported: Option<bool>,
    /// Une saisie corrigée proposée, jamais appliquée.
    pub suggestion: Option<String>,
    /// Les remarques, dans l'ordre.
    pub warnings: Vec<Warning>,
    /// La version du référentiel qui a répondu.
    pub referential_version: Option<String>,
}

impl LookupResult {
    /// La réponse en JSON compact, toutes les clés dans l'ordre de l'API, `null` quand on ne sait pas.
    pub fn to_json(&self) -> String {
        fn text(out: &mut String, value: Option<&str>) {
            match value {
                Some(s) => json::write_str(out, s),
                None => out.push_str("null"),
            }
        }
        let mut out = String::with_capacity(512);
        out.push_str("{\"input\":");
        json::write_str(&mut out, &self.input);
        out.push_str(if self.valid {
            ",\"valid\":true"
        } else {
            ",\"valid\":false"
        });
        out.push_str(",\"reason\":");
        text(&mut out, self.reason.map(Reason::as_str));
        out.push_str(",\"country\":");
        text(&mut out, self.country.as_deref());
        out.push_str(",\"flag\":");
        text(&mut out, self.flag.as_deref());
        out.push_str(",\"e164\":");
        text(&mut out, self.e164.as_deref());
        out.push_str(",\"national\":");
        text(&mut out, self.national.as_deref());
        out.push_str(",\"display\":");
        text(&mut out, self.display.as_deref());
        out.push_str(",\"type\":");
        text(&mut out, self.r#type.map(NumberType::as_str));
        out.push_str(",\"range\":");
        match &self.range {
            None => out.push_str("null"),
            Some(r) => {
                out.push_str("{\"prefix\":");
                json::write_str(&mut out, &r.prefix);
                out.push_str(",\"confidence\":");
                json::write_str(&mut out, r.confidence.as_str());
                out.push_str(",\"sources\":[");
                for (i, s) in r.sources.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    json::write_str(&mut out, s.as_str());
                }
                out.push_str("]}");
            }
        }
        out.push_str(",\"operator\":");
        match &self.operator {
            None => out.push_str("null"),
            Some(o) => {
                out.push_str("{\"code\":");
                json::write_str(&mut out, &o.code);
                out.push_str(",\"name\":");
                json::write_str(&mut out, &o.name);
                out.push_str(",\"state\":");
                json::write_str(&mut out, o.state.as_str());
                out.push_str(",\"basis\":");
                json::write_str(&mut out, o.basis.as_str());
                out.push('}');
            }
        }
        out.push_str(",\"mobile_money\":");
        match &self.mobile_money {
            None => out.push_str("null"),
            Some(m) => {
                out.push_str("{\"rail\":");
                json::write_str(&mut out, &m.rail);
                out.push_str(",\"basis\":");
                json::write_str(&mut out, m.basis.as_str());
                out.push('}');
            }
        }
        out.push_str(",\"ported\":");
        out.push_str(match self.ported {
            None => "null",
            Some(true) => "true",
            Some(false) => "false",
        });
        out.push_str(",\"suggestion\":");
        text(&mut out, self.suggestion.as_deref());
        out.push_str(",\"warnings\":[");
        for (i, w) in self.warnings.iter().enumerate() {
            if i > 0 {
                out.push(',');
            }
            json::write_str(&mut out, w.as_str());
        }
        out.push_str("],\"referential_version\":");
        text(&mut out, self.referential_version.as_deref());
        out.push('}');
        out
    }
}

/// Un export qui ne respecte pas le format 1 : rien n'est chargé.
/// · An export that does not match format 1: nothing is loaded.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InvalidExportError(String);

impl fmt::Display for InvalidExportError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl Error for InvalidExportError {}

/// Une version embarquée dans le paquet. · A version embedded in the package.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct EmbeddedVersion {
    /// ISO 3166-1 alpha-2.
    pub country: String,
    /// La version du référentiel, par exemple `"XA 2026.11.1"`.
    pub version: String,
    /// L'empreinte SHA-256 du fichier embarqué.
    pub sha256: String,
    /// La date de publication (ISO 8601).
    pub published_at: String,
    /// `"publication"`, ou `"seed"` : la graine compilée, embarquée en préversion (0.x) seulement.
    pub origin: String,
}

const TRIMMED: &[char] = &[' ', '\t', '\n', '\r', '\0', '\u{b}'];

fn is_digits(value: &str) -> bool {
    !value.is_empty() && value.bytes().all(|b| b.is_ascii_digit())
}

fn is_iso2(value: &str) -> bool {
    value.len() == 2 && value.bytes().all(|b| b.is_ascii_uppercase())
}

/// Comme `/^\+?[\d\s\-.()\/]+$/u` en PHP (PCRE en mode Unicode) : `\d` vaut tout
/// chiffre décimal Unicode ; `\s` les blancs ASCII, tout séparateur, et U+0085
/// et U+180E, que PCRE compte aussi.
fn allowed(raw: &str) -> bool {
    let body = raw.strip_prefix('+').unwrap_or(raw);
    !body.is_empty()
        && body.chars().all(|c| {
            "\t\n\u{b}\u{c}\r\u{85}\u{180e}-.()/".contains(c)
                || unicode::is_decimal_digit(c)
                || unicode::is_separator(c)
        })
}

/// Le drapeau en émoji, calculé : chaque lettre devient son symbole indicateur régional (U+1F1E6 pour A).
fn flag(iso2: &str) -> Option<String> {
    if !is_iso2(iso2) {
        return None;
    }
    iso2.bytes()
        .map(|b| char::from_u32(0x1F1E6 + u32::from(b - b'A')))
        .collect()
}

struct Operator {
    code: String,
    name: String,
    state: OperatorState,
    absorbed_by: Option<String>,
    momo_rail: Option<String>,
}

struct Range {
    prefix: String,
    kind: NumberType,
    operator: Option<String>,
    confidence: Confidence,
    sources: Vec<Source>,
    lengths: Option<Vec<usize>>,
}

struct Legacy {
    length: usize,
    prepend: Vec<(Vec<String>, String)>,
}

/// Une version publiée du référentiel d'un pays, lue depuis son export.
struct CountryExport {
    country: String,
    version: String,
    calling_code: String,
    lengths: Vec<usize>,
    trunk_prefix: Option<String>,
    international_prefixes: Vec<String>,
    display_groups: HashMap<usize, Vec<usize>>,
    legacy: Vec<Legacy>,
    short_codes: Vec<String>,
    operators: HashMap<String, Operator>,
    ranges: HashMap<String, Range>,
    longest_prefix: usize,
}

/// Une liste d'entiers strictement positifs, non vide.
fn positive_ints(value: Option<&Value>) -> Option<Vec<usize>> {
    let items = value?.as_array()?;
    if items.is_empty() {
        return None;
    }
    items
        .iter()
        .map(|v| {
            v.as_int()
                .filter(|n| *n > 0)
                .and_then(|n| usize::try_from(n).ok())
        })
        .collect()
}

/// `d.get(key) or <vide>` en Python : absent, null et toute valeur fausse donnent une liste vide.
fn list_or_empty(value: Option<&Value>) -> Option<&[Value]> {
    match value {
        None => Some(&[]),
        Some(v) if v.is_falsy() => Some(&[]),
        Some(v) => v.as_array(),
    }
}

/// Comme `list_or_empty`, pour un objet.
fn object_or_empty(value: Option<&Value>) -> Option<&[(String, Value)]> {
    match value {
        None => Some(&[]),
        Some(v) if v.is_falsy() => Some(&[]),
        Some(v) => v.as_object(),
    }
}

fn optional_str(value: Option<&Value>) -> Option<Option<String>> {
    match value {
        None | Some(Value::Null) => Some(None),
        Some(Value::Str(s)) => Some(Some(s.clone())),
        Some(_) => None,
    }
}

impl CountryExport {
    fn parse(d: &Value) -> Result<Self, InvalidExportError> {
        if d.as_object().is_none() {
            return Err(InvalidExportError(
                "Export: the document is not a JSON object.".into(),
            ));
        }
        let country = d
            .get("country")
            .and_then(Value::as_str)
            .unwrap_or("?")
            .to_string();
        let fail = |path: &str, problem: &str| {
            InvalidExportError(format!("Export {country}: {path} {problem}."))
        };
        let require = |ok: bool, path: &str, problem: &str| {
            if ok {
                Ok(())
            } else {
                Err(fail(path, problem))
            }
        };

        require(
            d.get("format").and_then(Value::as_int) == Some(1),
            "format",
            "must be 1",
        )?;
        require(
            is_iso2(&country),
            "country",
            "must be a two-letter ISO code",
        )?;
        let version = d
            .get("version")
            .and_then(Value::as_str)
            .filter(|v| !v.is_empty());
        let version = version
            .ok_or_else(|| fail("version", "is required"))?
            .to_string();

        let r = d
            .get("rules")
            .filter(|r| r.as_object().is_some())
            .ok_or_else(|| fail("rules", "is required"))?;
        let calling_code = r
            .get("calling_code")
            .and_then(Value::as_str)
            .filter(|c| (1..=3).contains(&c.len()) && is_digits(c) && !c.starts_with('0'))
            .ok_or_else(|| fail("rules.calling_code", "must be 1 to 3 digits"))?
            .to_string();
        let mut lengths = positive_ints(r.get("national_lengths")).ok_or_else(|| {
            fail(
                "rules.national_lengths",
                "must be a list of positive integers",
            )
        })?;
        lengths.sort_unstable();
        lengths.dedup();

        let trunk_prefix = match r.get("trunk_prefix") {
            None | Some(Value::Null) => None,
            Some(Value::Str(t)) if is_digits(t) => Some(t.clone()),
            Some(_) => return Err(fail("rules.trunk_prefix", "must be null or digits")),
        };

        let international: Option<Vec<String>> = r
            .get("international_prefixes")
            .and_then(Value::as_array)
            .and_then(|items| {
                if items.is_empty() {
                    return None;
                }
                items
                    .iter()
                    .map(|p| p.as_str().filter(|p| is_digits(p)).map(str::to_string))
                    .collect()
            });
        let mut international_prefixes = international.ok_or_else(|| {
            fail(
                "rules.international_prefixes",
                "must be a list of digit prefixes",
            )
        })?;
        // Le plus long d'abord (tri stable) : 010 ne doit pas se lire 0 suivi de 10.
        international_prefixes.sort_by_key(|p| std::cmp::Reverse(p.len()));

        let mut display_groups = HashMap::new();
        let groups = object_or_empty(r.get("display_groups"))
            .ok_or_else(|| fail("rules.display_groups", "must be an object"))?;
        for (length, split) in groups {
            let size = if is_digits(length) {
                length.parse::<usize>().ok()
            } else {
                None
            };
            let split = positive_ints(Some(split));
            match (size, split) {
                (Some(size), Some(split)) if split.iter().sum::<usize>() == size => {
                    display_groups.insert(size, split);
                }
                _ => {
                    return Err(fail(
                        &format!("rules.display_groups.{length}"),
                        "must split exactly this length",
                    ))
                }
            }
        }

        let mut legacy = Vec::new();
        let rules =
            list_or_empty(r.get("legacy")).ok_or_else(|| fail("rules.legacy", "must be a list"))?;
        for (i, rule) in rules.iter().enumerate() {
            let length = rule
                .get("length")
                .and_then(Value::as_int)
                .filter(|n| *n > 0)
                .and_then(|n| usize::try_from(n).ok())
                .filter(|n| !lengths.contains(n))
                .ok_or_else(|| {
                    fail(
                        &format!("rules.legacy.{i}.length"),
                        "must be a length that is no longer allowed",
                    )
                })?;
            let adds = list_or_empty(rule.get("prepend"))
                .ok_or_else(|| fail(&format!("rules.legacy.{i}.prepend"), "is empty"))?;
            let mut prepend = Vec::new();
            for (j, add) in adds.iter().enumerate() {
                let starts_with: Option<Vec<String>> = add
                    .get("starts_with")
                    .and_then(Value::as_array)
                    .and_then(|items| {
                        items
                            .iter()
                            .map(|s| s.as_str().filter(|s| is_digits(s)).map(str::to_string))
                            .collect()
                    });
                let digits = add
                    .get("add")
                    .and_then(Value::as_str)
                    .filter(|a| is_digits(a));
                match (starts_with, digits) {
                    (Some(starts_with), Some(digits)) => {
                        prepend.push((starts_with, digits.to_string()))
                    }
                    _ => {
                        return Err(fail(
                            &format!("rules.legacy.{i}.prepend.{j}"),
                            "must give starts_with (a list) and add (digits)",
                        ))
                    }
                }
            }
            require(
                !prepend.is_empty(),
                &format!("rules.legacy.{i}.prepend"),
                "is empty",
            )?;
            legacy.push(Legacy { length, prepend });
        }

        let short_codes: Option<Vec<String>> =
            list_or_empty(r.get("short_codes")).and_then(|items| {
                items
                    .iter()
                    .map(|m| {
                        m.as_str()
                            .filter(|m| {
                                !m.is_empty()
                                    && m.bytes().all(|b| {
                                        b.is_ascii_digit() || matches!(b, b'X' | b'Y' | b'Z')
                                    })
                            })
                            .map(str::to_string)
                    })
                    .collect()
            });
        let short_codes = short_codes.ok_or_else(|| {
            fail(
                "rules.short_codes",
                "must be a list of patterns (digits, X, Y, Z)",
            )
        })?;

        let mut operators = HashMap::new();
        let mut operator_order = Vec::new();
        let source = object_or_empty(d.get("operators"))
            .ok_or_else(|| fail("operators", "must be an object"))?;
        for (code, o) in source {
            let name = o
                .get("name")
                .and_then(Value::as_str)
                .ok_or_else(|| fail(&format!("operators.{code}.name"), "is required"))?;
            let state = o
                .get("state")
                .and_then(Value::as_str)
                .and_then(OperatorState::parse)
                .ok_or_else(|| fail(&format!("operators.{code}.state"), "is unknown"))?;
            let absorbed_by = optional_str(o.get("absorbed_by")).ok_or_else(|| {
                fail(
                    &format!("operators.{code}.absorbed_by"),
                    "names a missing operator",
                )
            })?;
            let momo_rail = optional_str(o.get("momo_rail")).ok_or_else(|| {
                fail(
                    &format!("operators.{code}.momo_rail"),
                    "must be null or a string",
                )
            })?;
            operator_order.push(code.clone());
            operators.insert(
                code.clone(),
                Operator {
                    code: code.clone(),
                    name: name.to_string(),
                    state,
                    absorbed_by,
                    momo_rail,
                },
            );
        }
        for code in &operator_order {
            if let Some(target) = &operators[code].absorbed_by {
                require(
                    operators.contains_key(target),
                    &format!("operators.{code}.absorbed_by"),
                    "names a missing operator",
                )?;
            }
        }

        let mut ranges = HashMap::new();
        let source = d
            .get("ranges")
            .and_then(Value::as_object)
            .filter(|r| !r.is_empty());
        for (prefix, p) in source.ok_or_else(|| fail("ranges", "is required"))? {
            let path = format!("ranges.{prefix}");
            require(is_digits(prefix), &path, "is not a digit prefix")?;
            let kind = p
                .get("type")
                .and_then(Value::as_str)
                .and_then(NumberType::parse)
                .filter(|t| *t != NumberType::ShortCode)
                .ok_or_else(|| fail(&format!("{path}.type"), "is unknown"))?;
            let confidence = p
                .get("confidence")
                .and_then(Value::as_str)
                .and_then(Confidence::parse)
                .ok_or_else(|| fail(&format!("{path}.confidence"), "is unknown"))?;
            let operator = optional_str(p.get("operator"))
                .filter(|op| op.as_ref().map_or(true, |op| operators.contains_key(op)))
                .ok_or_else(|| fail(&format!("{path}.operator"), "names a missing operator"))?;
            let sources: Option<Vec<Source>> = list_or_empty(p.get("sources")).and_then(|items| {
                items
                    .iter()
                    .map(|s| s.as_str().and_then(Source::parse))
                    .collect()
            });
            let sources = sources
                .ok_or_else(|| fail(&format!("{path}.sources"), "contains an unknown kind"))?;
            let range_lengths = match p.get("lengths") {
                None | Some(Value::Null) => None,
                value => Some(
                    positive_ints(value)
                        .filter(|l| l.iter().all(|n| lengths.contains(n)))
                        .ok_or_else(|| {
                            fail(
                                &format!("{path}.lengths"),
                                "must be a subset of the country lengths",
                            )
                        })?,
                ),
            };
            ranges.insert(
                prefix.clone(),
                Range {
                    prefix: prefix.clone(),
                    kind,
                    operator,
                    confidence,
                    sources,
                    lengths: range_lengths,
                },
            );
        }
        let longest_prefix = ranges.keys().map(String::len).max().unwrap_or(0);

        Ok(CountryExport {
            country,
            version,
            calling_code,
            lengths,
            trunk_prefix,
            international_prefixes,
            display_groups,
            legacy,
            short_codes,
            operators,
            ranges,
            longest_prefix,
        })
    }

    /// La plage du plus long préfixe qui commence le numéro national.
    fn range_for(&self, national: &str) -> Option<&Range> {
        (1..=self.longest_prefix.min(national.len()))
            .rev()
            .find_map(|n| self.ranges.get(&national[..n]))
    }

    fn allows(&self, length: usize) -> bool {
        self.lengths.contains(&length)
    }

    fn shortest(&self) -> usize {
        self.lengths[0]
    }

    fn longest(&self) -> usize {
        self.lengths[self.lengths.len() - 1]
    }

    fn is_short_code(&self, digits: &str) -> bool {
        self.short_codes.iter().any(|pattern| {
            pattern.len() == digits.len()
                && pattern.bytes().zip(digits.bytes()).all(|(c, d)| {
                    if matches!(c, b'X' | b'Y' | b'Z') {
                        d.is_ascii_digit()
                    } else {
                        c == d
                    }
                })
        })
    }

    /// La forme moderne d'un ancien format, ou None. Une suggestion, jamais une correction.
    fn legacy_suggestion(&self, digits: &str) -> Option<String> {
        self.legacy
            .iter()
            .filter(|rule| rule.length == digits.len())
            .find_map(|rule| {
                rule.prepend
                    .iter()
                    .find(|(starts_with, _)| {
                        starts_with.is_empty()
                            || starts_with.iter().any(|s| digits.starts_with(s.as_str()))
                    })
                    .map(|(_, add)| format!("{add}{digits}"))
            })
    }

    fn e164(&self, national: &str) -> String {
        format!("+{}{}", self.calling_code, national)
    }

    /// « +990 70 00 00 00 » : l'indicatif, puis les groupes de la longueur, sinon d'un bloc.
    fn display(&self, national: &str) -> String {
        let whole = [national.len()];
        let sizes = self
            .display_groups
            .get(&national.len())
            .map_or(&whole[..], Vec::as_slice);
        let mut parts = Vec::with_capacity(sizes.len());
        let mut start = 0;
        for size in sizes {
            let end = (start + size).min(national.len());
            parts.push(&national[start.min(end)..end]);
            start += size;
        }
        format!("+{} {}", self.calling_code, parts.join(" "))
    }

    /// Un début se retire s'il laisse une longueur nationale et que le tout n'en était pas une.
    fn removable(&self, digits: &str, start: Option<&str>) -> bool {
        match start {
            Some(start) => {
                digits.starts_with(start)
                    && self.allows(digits.len() - start.len())
                    && !self.allows(digits.len())
            }
            None => false,
        }
    }
}

struct Answer<'a> {
    reason: Option<Reason>,
    export: Option<&'a CountryExport>,
    national: Option<String>,
    kind: Option<NumberType>,
    range: Option<&'a Range>,
    suggestion: Option<String>,
    warnings: Vec<Warning>,
}

impl<'a> Answer<'a> {
    fn failed(reason: Reason) -> Self {
        Answer {
            reason: Some(reason),
            export: None,
            national: None,
            kind: None,
            range: None,
            suggestion: None,
            warnings: Vec::new(),
        }
    }

    /// La forme publique : toutes les clés, toujours ; `ported` reste `None` tant que le réseau n'a pas été interrogé.
    fn into_result(self, input: &str) -> LookupResult {
        let valid = self.reason.is_none();
        let e = self.export;
        let operator = match (e, self.range.and_then(|r| r.operator.as_ref())) {
            (Some(e), Some(code)) => e.operators.get(code),
            _ => None,
        };
        let national = self.national.as_deref().unwrap_or("");
        LookupResult {
            input: input.to_string(),
            valid,
            reason: self.reason,
            country: e.map(|e| e.country.clone()),
            flag: e.and_then(|e| flag(&e.country)),
            e164: e.filter(|_| valid).map(|e| e.e164(national)),
            national: self.national.clone(),
            display: e.filter(|_| valid).map(|e| e.display(national)),
            r#type: self.kind,
            range: self.range.map(|r| RangeInfo {
                prefix: r.prefix.clone(),
                confidence: r.confidence,
                sources: r.sources.clone(),
            }),
            operator: operator.map(|o| OperatorInfo {
                code: o.code.clone(),
                name: o.name.clone(),
                state: o.state,
                basis: Basis::Prefix,
            }),
            mobile_money: match operator {
                Some(o) if valid && self.kind == Some(NumberType::Mobile) => {
                    o.momo_rail.as_ref().map(|rail| MobileMoney {
                        rail: rail.clone(),
                        basis: Basis::Prefix,
                    })
                }
                _ => None,
            },
            ported: None,
            suggestion: self.suggestion,
            warnings: self.warnings,
            referential_version: e.map(|e| e.version.clone()),
        }
    }
}

/// Des versions publiées du référentiel, une par pays, et la recherche dans celles-ci.
/// · Published referential versions, one per country, and the lookup in them.
pub struct Referential {
    exports: Vec<CountryExport>,
    by_country: HashMap<String, usize>,
    by_calling_code: HashMap<String, usize>,
}

impl fmt::Debug for Referential {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("Referential")
            .field("countries", &self.countries())
            .finish()
    }
}

impl Referential {
    /// Des exports en texte JSON (format 1), un par pays. Le premier export invalide arrête tout : rien n'est chargé.
    pub fn from_json<I, S>(documents: I) -> Result<Self, InvalidExportError>
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        let mut referential = Referential {
            exports: Vec::new(),
            by_country: HashMap::new(),
            by_calling_code: HashMap::new(),
        };
        for document in documents {
            let value = json::parse(document.as_ref()).map_err(|error| {
                InvalidExportError(format!("Export: not valid JSON ({error})."))
            })?;
            let e = CountryExport::parse(&value)?;
            if referential.by_country.contains_key(&e.country) {
                return Err(InvalidExportError(format!(
                    "Two exports for {}: one per country.",
                    e.country
                )));
            }
            if let Some(&other) = referential.by_calling_code.get(&e.calling_code) {
                // Le format 1 ne sait pas départager deux pays d'un même indicatif.
                return Err(InvalidExportError(format!(
                    "Calling code {} is shared by {} and {}.",
                    e.calling_code, e.country, referential.exports[other].country
                )));
            }
            let index = referential.exports.len();
            referential.by_country.insert(e.country.clone(), index);
            referential
                .by_calling_code
                .insert(e.calling_code.clone(), index);
            referential.exports.push(e);
        }
        Ok(referential)
    }

    /// Un fichier d'export par pays.
    pub fn from_files<I, P>(paths: I) -> Result<Self, InvalidExportError>
    where
        I: IntoIterator<Item = P>,
        P: AsRef<Path>,
    {
        let mut documents = Vec::new();
        for path in paths {
            let path = path.as_ref();
            let text = std::fs::read_to_string(path).map_err(|_| {
                InvalidExportError(format!("Export file unreadable: {}", path.display()))
            })?;
            documents.push(text);
        }
        Self::from_json(documents)
    }

    /// Les pays chargés, dans l'ordre de chargement.
    pub fn countries(&self) -> Vec<String> {
        self.exports.iter().map(|e| e.country.clone()).collect()
    }

    /// La réponse pour une saisie. `country` : le pays d'une saisie nationale (ISO, deux lettres).
    pub fn lookup(&self, number: &str, country: Option<&str>) -> LookupResult {
        self.answer(number, country).into_result(number)
    }

    fn answer(&self, number: &str, country: Option<&str>) -> Answer<'_> {
        let raw = number.trim_matches(TRIMMED);
        if raw.is_empty() {
            return Answer::failed(Reason::EmptyInput);
        }
        if !allowed(raw) {
            return Answer::failed(Reason::InvalidCharacters);
        }
        let mut digits: String = raw.chars().filter(char::is_ascii_digit).collect();
        if digits.is_empty() {
            return Answer::failed(Reason::EmptyInput);
        }

        let mut context = None;
        if let Some(country) = country {
            match self.by_country.get(&country.to_ascii_uppercase()) {
                Some(&index) => context = Some(&self.exports[index]),
                None => return Answer::failed(Reason::CountryUnknown),
            }
        }

        let mut international = raw.starts_with('+');
        if let (false, Some(c)) = (international, context) {
            if let Some(prefix) = c
                .international_prefixes
                .iter()
                .find(|p| digits.starts_with(p.as_str()))
            {
                international = true;
                digits = digits[prefix.len()..].to_string();
            }
        }

        let mut warnings = Vec::new();
        let e = if international {
            let Some(e) = self.by_calling_code_of(&digits) else {
                return Answer::failed(Reason::CountryUnknown);
            };
            if context.is_some_and(|c| !std::ptr::eq(c, e)) {
                warnings.push(Warning::CountryFromCallingCode);
            }
            digits = digits[e.calling_code.len()..].to_string();
            if e.removable(&digits, e.trunk_prefix.as_deref()) {
                digits = digits[e.trunk_prefix.as_deref().map_or(0, str::len)..].to_string();
                warnings.push(Warning::TrunkPrefixInInternational);
            }
            e
        } else {
            let Some(e) = context else {
                return Answer::failed(Reason::CountryRequired);
            };
            if e.removable(&digits, Some(&e.calling_code)) {
                // L'indicatif tapé sans « + » : retiré seulement si le reste a encore une longueur nationale.
                digits = digits[e.calling_code.len()..].to_string();
            } else if let Some(trunk) = e
                .trunk_prefix
                .as_deref()
                .filter(|t| digits.starts_with(t) && e.allows(digits.len() - t.len()))
            {
                digits = digits[trunk.len()..].to_string();
            } else if e.trunk_prefix.is_none()
                && digits.starts_with('0')
                && e.allows(digits.len() - 1)
                && !e.allows(digits.len())
            {
                // Le réflexe d'un autre pays : un 0 devant. On le dit, on ne corrige pas.
                let mut answer = Answer::failed(Reason::UnexpectedLeadingZero);
                answer.export = Some(e);
                answer.suggestion = Some(e.e164(&digits[1..]));
                return answer;
            }
            e
        };

        Self::classify(e, digits, warnings)
    }

    fn classify(e: &CountryExport, national: String, mut warnings: Vec<Warning>) -> Answer<'_> {
        let length = national.len();
        fn fail<'a>(
            e: &'a CountryExport,
            reason: Reason,
            range: Option<&'a Range>,
            suggestion: Option<String>,
            kind: Option<NumberType>,
            warnings: Vec<Warning>,
            national: String,
        ) -> Answer<'a> {
            Answer {
                reason: Some(reason),
                export: Some(e),
                national: Some(national),
                kind,
                range,
                suggestion,
                warnings,
            }
        }

        if length < e.shortest() && e.is_short_code(&national) {
            return fail(
                e,
                Reason::ShortCode,
                None,
                None,
                Some(NumberType::ShortCode),
                warnings,
                national,
            );
        }
        if let Some(suggestion) = e.legacy_suggestion(&national) {
            return fail(
                e,
                Reason::LegacyFormat,
                None,
                Some(e.e164(&suggestion)),
                None,
                warnings,
                national,
            );
        }
        if length < e.shortest() {
            return fail(
                e,
                Reason::NumberTooShort,
                None,
                None,
                None,
                warnings,
                national,
            );
        }
        if length > e.longest() {
            return fail(
                e,
                Reason::NumberTooLong,
                None,
                None,
                None,
                warnings,
                national,
            );
        }
        if !e.allows(length) {
            return fail(
                e,
                Reason::InvalidLength,
                None,
                None,
                None,
                warnings,
                national,
            );
        }

        let Some(found) = e.range_for(&national) else {
            return fail(
                e,
                Reason::RangeUnknown,
                None,
                None,
                None,
                warnings,
                national,
            );
        };
        if found.lengths.as_ref().is_some_and(|l| !l.contains(&length)) {
            return fail(
                e,
                Reason::InvalidLength,
                Some(found),
                None,
                Some(found.kind),
                warnings,
                national,
            );
        }
        if found.confidence == Confidence::Unassigned {
            return fail(
                e,
                Reason::RangeUnassigned,
                Some(found),
                None,
                Some(found.kind),
                warnings,
                national,
            );
        }

        match found.confidence {
            Confidence::Observed => warnings.push(Warning::RangeNotInRegulatorPlan),
            Confidence::Contested => warnings.push(Warning::SourcesDisagree),
            _ => {}
        }
        let state = found
            .operator
            .as_ref()
            .and_then(|op| e.operators.get(op))
            .map_or(OperatorState::Active, |o| o.state);
        match state {
            OperatorState::Troubled => warnings.push(Warning::OperatorTroubled),
            OperatorState::Closed => warnings.push(Warning::OperatorClosed),
            OperatorState::Absorbed => warnings.push(Warning::OperatorAbsorbed),
            OperatorState::Active => {}
        }

        Answer {
            reason: None,
            export: Some(e),
            national: Some(national),
            kind: Some(found.kind),
            range: Some(found),
            suggestion: None,
            warnings,
        }
    }

    /// Le pays dont l'indicatif est le plus long début des chiffres (1 à 3).
    fn by_calling_code_of(&self, digits: &str) -> Option<&CountryExport> {
        [3, 2, 1]
            .iter()
            .find_map(|&n| self.by_calling_code.get(&digits[..n.min(digits.len())]))
            .map(|&i| &self.exports[i])
    }
}

static EMBEDDED: OnceLock<Referential> = OnceLock::new();

/// Les versions embarquées dans le paquet, chargées une fois.
/// · The versions embedded in the package, loaded once.
pub fn embedded() -> &'static Referential {
    EMBEDDED.get_or_init(|| {
        Referential::from_json(donnees::EXPORTS.iter())
            .expect("the embedded data is checked before every release")
    })
}

/// Ce que le paquet embarque : pays, version, empreinte SHA-256 du fichier, date et origine.
pub fn embedded_versions() -> Vec<EmbeddedVersion> {
    let manifest = json::parse(donnees::MANIFEST)
        .expect("the embedded manifest is checked before every release");
    let text = |entry: &Value, key: &str| {
        entry
            .get(key)
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string()
    };
    manifest
        .get("exports")
        .and_then(Value::as_array)
        .unwrap_or_default()
        .iter()
        .map(|entry| EmbeddedVersion {
            country: text(entry, "country"),
            version: text(entry, "version"),
            sha256: text(entry, "sha256"),
            published_at: text(entry, "published_at"),
            origin: text(entry, "origin"),
        })
        .collect()
}

/// Chercher dans les versions embarquées. · Look up in the embedded versions.
pub fn lookup(number: &str, country: Option<&str>) -> LookupResult {
    embedded().lookup(number, country)
}
