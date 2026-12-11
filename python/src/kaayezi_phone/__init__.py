"""kaayezi-phone : le moteur de Kaayezi, hors ligne.

Une saisie et des versions publiées du référentiel entrent, la réponse de
``POST /v1/numbers/lookup`` sort, avec les mêmes clés dans le même ordre.
Son comportement est celui que fixent les jeux de conformité du dépôt
(conformite/) : tout écart avec eux est un bogue.

Aucun pays dans ce code : tout vient des exports chargés. Aucune
entrée-sortie pendant une recherche, aucun journal : le numéro ne fait que
passer. Bibliothèque standard seulement, Python 3.9 ou plus.
"""

from __future__ import annotations

import json
import re
import unicodedata
from importlib import resources
from os import PathLike
from typing import Any, Dict, Iterable, List, Optional, Union

__all__ = ["InvalidExportError", "Referential", "embedded", "embedded_versions", "lookup"]

RANGE_TYPES = ("mobile", "fixed_line", "special")
CONFIDENCES = ("assigned", "observed", "regulator_only", "contested", "unassigned")
SOURCES = ("network", "operator", "regulator", "field", "public_database", "user_report")
OPERATOR_STATES = ("active", "troubled", "closed", "absorbed")
STATE_WARNINGS = {"troubled": "OPERATOR_TROUBLED", "closed": "OPERATOR_CLOSED", "absorbed": "OPERATOR_ABSORBED"}

# Les caractères que retire trim() de PHP, ni plus ni moins.
_TRIMMED = " \t\n\r\0\x0b"
_ASCII_DIGITS = re.compile(r"^[0-9]+\Z")


class InvalidExportError(ValueError):
    """Un export qui ne respecte pas le format 1 : rien n'est chargé."""


def _is_digits(value: Any) -> bool:
    return isinstance(value, str) and _ASCII_DIGITS.match(value) is not None


def _is_positive_ints(value: Any) -> bool:
    return (isinstance(value, list) and len(value) > 0
            and all(isinstance(v, int) and not isinstance(v, bool) and v > 0 for v in value))


def _allowed(raw: str) -> bool:
    """Comme /^\\+?[\\d\\s\\-.()\\/]+$/u en PHP (PCRE en mode Unicode) : \\d vaut
    tout chiffre décimal Unicode ; \\s les blancs ASCII, tout séparateur, et
    U+0085 et U+180E, que PCRE compte aussi (relevé point par point)."""
    body = raw[1:] if raw.startswith("+") else raw
    if body == "":
        return False
    for c in body:
        if c in "\t\n\x0b\x0c\r\x85\u180e-.()/":
            continue
        category = unicodedata.category(c)
        if category != "Nd" and not category.startswith("Z"):
            return False
    return True


def _ascii_upper(s: str) -> str:
    return s.translate(str.maketrans("abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"))


def _flag(iso2: str) -> Optional[str]:
    """Le drapeau en émoji, calculé : chaque lettre devient son symbole
    indicateur régional (U+1F1E6 pour A)."""
    if re.match(r"^[A-Z]{2}\Z", iso2) is None:
        return None
    return chr(0x1F1E6 + ord(iso2[0]) - 65) + chr(0x1F1E6 + ord(iso2[1]) - 65)


class _CountryExport:
    """Une version publiée du référentiel d'un pays, lue depuis son export."""

    def __init__(self, d: Any) -> None:
        if not isinstance(d, dict):
            raise InvalidExportError("Export: the document is not a JSON object.")
        country = d["country"] if isinstance(d.get("country"), str) else "?"

        def require(ok: bool, path: str, problem: str) -> None:
            if not ok:
                raise InvalidExportError(f"Export {country}: {path} {problem}.")

        fmt = d.get("format")
        require(isinstance(fmt, int) and not isinstance(fmt, bool) and fmt == 1, "format", "must be 1")
        require(re.match(r"^[A-Z]{2}\Z", country) is not None, "country", "must be a two-letter ISO code")
        require(isinstance(d.get("version"), str) and d["version"] != "", "version", "is required")

        r = d.get("rules")
        require(isinstance(r, dict), "rules", "is required")
        calling_code = r.get("calling_code")
        require(isinstance(calling_code, str) and re.match(r"^[1-9][0-9]{0,2}\Z", calling_code) is not None,
                "rules.calling_code", "must be 1 to 3 digits")
        lengths = r.get("national_lengths")
        require(_is_positive_ints(lengths), "rules.national_lengths", "must be a list of positive integers")
        lengths = sorted(set(lengths))

        trunk = r.get("trunk_prefix")
        require(trunk is None or _is_digits(trunk), "rules.trunk_prefix", "must be null or digits")

        international = r.get("international_prefixes")
        require(isinstance(international, list) and len(international) > 0 and all(_is_digits(p) for p in international),
                "rules.international_prefixes", "must be a list of digit prefixes")
        # Le plus long d'abord (tri stable) : 010 ne doit pas se lire 0 suivi de 10.
        international = sorted(international, key=len, reverse=True)

        groups: Dict[int, List[int]] = {}
        for length, split in (r.get("display_groups") or {}).items():
            require(_is_positive_ints(split) and str(length).isdigit() and sum(split) == int(length),
                    f"rules.display_groups.{length}", "must split exactly this length")
            groups[int(length)] = split

        legacy = []
        for i, rule in enumerate(r.get("legacy") or []):
            length = rule.get("length") if isinstance(rule, dict) else None
            require(isinstance(length, int) and not isinstance(length, bool) and length > 0 and length not in lengths,
                    f"rules.legacy.{i}.length", "must be a length that is no longer allowed")
            prepend = []
            for j, add in enumerate(rule.get("prepend") or []):
                starts_with = add.get("starts_with") if isinstance(add, dict) else None
                require(isinstance(starts_with, list) and all(_is_digits(s) for s in starts_with) and _is_digits(add.get("add")),
                        f"rules.legacy.{i}.prepend.{j}", "must give starts_with (a list) and add (digits)")
                prepend.append((list(starts_with), add["add"]))
            require(len(prepend) > 0, f"rules.legacy.{i}.prepend", "is empty")
            legacy.append((length, prepend))

        short_codes = r.get("short_codes") or []
        require(isinstance(short_codes, list)
                and all(isinstance(m, str) and re.match(r"^[0-9XYZ]+\Z", m) is not None for m in short_codes),
                "rules.short_codes", "must be a list of patterns (digits, X, Y, Z)")

        operators: Dict[str, Dict[str, Any]] = {}
        for code, o in (d.get("operators") or {}).items():
            require(isinstance(o, dict) and isinstance(o.get("name"), str), f"operators.{code}.name", "is required")
            require(o.get("state") in OPERATOR_STATES, f"operators.{code}.state", "is unknown")
            operators[code] = {"code": code, "name": o["name"], "state": o["state"],
                               "absorbed_by": o.get("absorbed_by"), "momo_rail": o.get("momo_rail")}
        for o in operators.values():
            require(o["absorbed_by"] is None or o["absorbed_by"] in operators,
                    f"operators.{o['code']}.absorbed_by", "names a missing operator")

        ranges: Dict[str, Dict[str, Any]] = {}
        source = d.get("ranges")
        require(isinstance(source, dict) and len(source) > 0, "ranges", "is required")
        for prefix, p in source.items():
            path = f"ranges.{prefix}"
            require(_is_digits(prefix), path, "is not a digit prefix")
            require(isinstance(p, dict) and p.get("type") in RANGE_TYPES, f"{path}.type", "is unknown")
            require(p.get("confidence") in CONFIDENCES, f"{path}.confidence", "is unknown")
            op = p.get("operator")
            require(op is None or op in operators, f"{path}.operator", "names a missing operator")
            sources = p.get("sources") or []
            require(isinstance(sources, list) and all(s in SOURCES for s in sources), f"{path}.sources", "contains an unknown kind")
            range_lengths = p.get("lengths")
            require(range_lengths is None or (_is_positive_ints(range_lengths) and all(n in lengths for n in range_lengths)),
                    f"{path}.lengths", "must be a subset of the country lengths")
            ranges[prefix] = {"prefix": prefix, "type": p["type"], "operator": op, "confidence": p["confidence"],
                              "sources": list(sources), "lengths": range_lengths}

        self.country: str = country
        self.version: str = d["version"]
        self.calling_code: str = calling_code
        self.lengths: List[int] = lengths
        self.trunk_prefix: Optional[str] = trunk
        self.international_prefixes: List[str] = international
        self.display_groups = groups
        self.legacy = legacy
        self.short_codes: List[str] = list(short_codes)
        self.operators = operators
        self.ranges = ranges
        self.longest_prefix = max(len(p) for p in ranges)

    def range_for(self, national: str) -> Optional[Dict[str, Any]]:
        """La plage du plus long préfixe qui commence le numéro national."""
        for n in range(min(self.longest_prefix, len(national)), 0, -1):
            found = self.ranges.get(national[:n])
            if found is not None:
                return found
        return None

    def allows(self, length: int) -> bool:
        return length in self.lengths

    def is_short_code(self, digits: str) -> bool:
        return any(
            len(pattern) == len(digits)
            and all((d in "0123456789") if c in "XYZ" else c == d for c, d in zip(pattern, digits))
            for pattern in self.short_codes
        )

    def legacy_suggestion(self, digits: str) -> Optional[str]:
        """La forme moderne d'un ancien format, ou None. Une suggestion, jamais une correction."""
        for length, prepend in self.legacy:
            if length != len(digits):
                continue
            for starts_with, add in prepend:
                if not starts_with or any(digits.startswith(s) for s in starts_with):
                    return add + digits
        return None

    def e164(self, national: str) -> str:
        return f"+{self.calling_code}{national}"

    def display(self, national: str) -> str:
        """« +990 70 00 00 00 » : l'indicatif, puis les groupes de la longueur, sinon d'un bloc."""
        parts = []
        start = 0
        for size in self.display_groups.get(len(national), [len(national)]):
            parts.append(national[start:start + size])
            start += size
        return f"+{self.calling_code} " + " ".join(parts)


def _result(
    input: str,
    reason: Optional[str],
    e: Optional[_CountryExport] = None,
    national: Optional[str] = None,
    type: Optional[str] = None,
    range_: Optional[Dict[str, Any]] = None,
    suggestion: Optional[str] = None,
    warnings: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """La forme publique : toutes les clés, toujours, dans cet ordre ; None
    quand on ne sait pas. ``ported`` reste None tant que le réseau n'a pas été
    interrogé, jamais False."""
    valid = reason is None
    operator = e.operators[range_["operator"]] if e is not None and range_ is not None and range_["operator"] is not None else None
    return {
        "input": input,
        "valid": valid,
        "reason": reason,
        "country": e.country if e is not None else None,
        "flag": _flag(e.country) if e is not None else None,
        "e164": e.e164(national or "") if valid and e is not None else None,
        "national": national,
        "display": e.display(national or "") if valid and e is not None else None,
        "type": type,
        "range": None if range_ is None else {
            "prefix": range_["prefix"], "confidence": range_["confidence"], "sources": list(range_["sources"]),
        },
        "operator": None if operator is None else {
            "code": operator["code"], "name": operator["name"], "state": operator["state"], "basis": "prefix",
        },
        "mobile_money": {"rail": operator["momo_rail"], "basis": "prefix"}
        if valid and type == "mobile" and operator is not None and operator["momo_rail"] is not None else None,
        "ported": None,
        "suggestion": suggestion,
        "warnings": list(warnings or []),
        "referential_version": e.version if e is not None else None,
    }


def _removable(e: _CountryExport, digits: str, start: Optional[str]) -> bool:
    """Un début se retire s'il laisse une longueur nationale et que le tout n'en était pas une."""
    return (start is not None and digits.startswith(start)
            and e.allows(len(digits) - len(start)) and not e.allows(len(digits)))


class Referential:
    """Des versions publiées du référentiel, une par pays, et la recherche dans celles-ci."""

    def __init__(self, exports: Iterable[Union[Dict[str, Any], str]]) -> None:
        """``exports`` : les exports, dictionnaires ou texte JSON, une version par pays."""
        self._by_country: Dict[str, _CountryExport] = {}
        self._by_calling_code: Dict[str, _CountryExport] = {}
        for document in exports:
            if isinstance(document, str):
                try:
                    document = json.loads(document)
                except ValueError as error:
                    raise InvalidExportError(f"Export: not valid JSON ({error}).") from error
            e = _CountryExport(document)
            if e.country in self._by_country:
                raise InvalidExportError(f"Two exports for {e.country}: one per country.")
            other = self._by_calling_code.get(e.calling_code)
            if other is not None:
                # Le format 1 ne sait pas départager deux pays d'un même indicatif.
                raise InvalidExportError(f"Calling code {e.calling_code} is shared by {e.country} and {other.country}.")
            self._by_country[e.country] = e
            self._by_calling_code[e.calling_code] = e

    @classmethod
    def from_files(cls, paths: Iterable[Union[str, PathLike]]) -> "Referential":
        """Un fichier d'export par pays."""
        documents = []
        for path in paths:
            try:
                with open(path, encoding="utf-8") as f:
                    documents.append(f.read())
            except OSError as error:
                raise InvalidExportError(f"Export file unreadable: {path}") from error
        return cls(documents)

    def countries(self) -> List[str]:
        """Les pays chargés."""
        return list(self._by_country)

    def lookup(self, number: str, country: Optional[str] = None) -> Dict[str, Any]:
        """La réponse pour une saisie, avec les clés de ``POST /v1/numbers/lookup``.

        ``country`` : le pays d'une saisie nationale (ISO, deux lettres).
        """
        raw = number.strip(_TRIMMED)
        if raw == "":
            return _result(number, "EMPTY_INPUT")
        if not _allowed(raw):
            return _result(number, "INVALID_CHARACTERS")
        digits = "".join(c for c in raw if c in "0123456789")
        if digits == "":
            return _result(number, "EMPTY_INPUT")

        context = None
        if country is not None:
            context = self._by_country.get(_ascii_upper(country))
            if context is None:
                return _result(number, "COUNTRY_UNKNOWN")

        international = raw.startswith("+")
        if not international and context is not None:
            for prefix in context.international_prefixes:
                if digits.startswith(prefix):
                    international = True
                    digits = digits[len(prefix):]
                    break

        warnings: List[str] = []
        if international:
            e = self._by_calling_code_of(digits)
            if e is None:
                return _result(number, "COUNTRY_UNKNOWN")
            if context is not None and context is not e:
                warnings.append("COUNTRY_FROM_CALLING_CODE")
            digits = digits[len(e.calling_code):]
            if _removable(e, digits, e.trunk_prefix):
                digits = digits[len(e.trunk_prefix or ""):]
                warnings.append("TRUNK_PREFIX_IN_INTERNATIONAL")
        elif context is None:
            return _result(number, "COUNTRY_REQUIRED")
        else:
            e = context
            if _removable(e, digits, e.calling_code):
                # L'indicatif tapé sans « + » : retiré seulement si le reste a encore une longueur nationale.
                digits = digits[len(e.calling_code):]
            elif (e.trunk_prefix is not None and digits.startswith(e.trunk_prefix)
                  and e.allows(len(digits) - len(e.trunk_prefix))):
                digits = digits[len(e.trunk_prefix):]
            elif (e.trunk_prefix is None and digits.startswith("0")
                  and e.allows(len(digits) - 1) and not e.allows(len(digits))):
                # Le réflexe d'un autre pays : un 0 devant. On le dit, on ne corrige pas.
                return _result(number, "UNEXPECTED_LEADING_ZERO", e, suggestion=e.e164(digits[1:]))

        return self._classify(number, e, digits, warnings)

    @staticmethod
    def _classify(input: str, e: _CountryExport, national: str, warnings: List[str]) -> Dict[str, Any]:
        length = len(national)

        def fail(reason: str, range_: Optional[Dict[str, Any]] = None, suggestion: Optional[str] = None,
                 type: Optional[str] = None) -> Dict[str, Any]:
            return _result(input, reason, e, national, type, range_, suggestion, warnings)

        if length < e.lengths[0] and e.is_short_code(national):
            return fail("SHORT_CODE", type="short_code")
        suggestion = e.legacy_suggestion(national)
        if suggestion is not None:
            return fail("LEGACY_FORMAT", suggestion=e.e164(suggestion))
        if length < e.lengths[0]:
            return fail("NUMBER_TOO_SHORT")
        if length > e.lengths[-1]:
            return fail("NUMBER_TOO_LONG")
        if not e.allows(length):
            return fail("INVALID_LENGTH")

        found = e.range_for(national)
        if found is None:
            return fail("RANGE_UNKNOWN")
        if found["lengths"] is not None and length not in found["lengths"]:
            return fail("INVALID_LENGTH", found, type=found["type"])
        if found["confidence"] == "unassigned":
            return fail("RANGE_UNASSIGNED", found, type=found["type"])

        if found["confidence"] == "observed":
            warnings.append("RANGE_NOT_IN_REGULATOR_PLAN")
        elif found["confidence"] == "contested":
            warnings.append("SOURCES_DISAGREE")
        state = e.operators[found["operator"]]["state"] if found["operator"] is not None else "active"
        if state in STATE_WARNINGS:
            warnings.append(STATE_WARNINGS[state])

        return _result(input, None, e, national, found["type"], found, None, warnings)

    def _by_calling_code_of(self, digits: str) -> Optional[_CountryExport]:
        """Le pays dont l'indicatif est le plus long début des chiffres (1 à 3)."""
        for n in (3, 2, 1):
            e = self._by_calling_code.get(digits[:n])
            if e is not None:
                return e
        return None


def _manifest() -> Dict[str, Any]:
    return json.loads(resources.files(__name__).joinpath("donnees").joinpath("manifest.json").read_text(encoding="utf-8"))


_embedded: Optional[Referential] = None


def embedded() -> Referential:
    """Les versions embarquées dans le paquet, chargées une fois."""
    global _embedded
    if _embedded is None:
        folder = resources.files(__name__).joinpath("donnees")
        _embedded = Referential(folder.joinpath(entry["file"]).read_text(encoding="utf-8")
                                for entry in _manifest()["exports"])
    return _embedded


def embedded_versions() -> List[Dict[str, str]]:
    """Ce que le paquet embarque : pays, version, empreinte SHA-256 du fichier, date et origine.

    L'origine vaut "publication", ou "seed" : la graine compilée, embarquée en préversion (0.x) seulement.
    """
    return [{"country": e["country"], "version": e["version"], "sha256": e["sha256"], "published_at": e["published_at"],
             "origin": e["origin"]}
            for e in _manifest()["exports"]]


def lookup(number: str, country: Optional[str] = None) -> Dict[str, Any]:
    """Chercher dans les versions embarquées."""
    return embedded().lookup(number, country)
