#!/usr/bin/env python3
"""Donne ou change la version des paquets, la même pour les trois.

    python3 outils/version.py                    # affiche la version, et refuse si les paquets divergent
    python3 outils/version.py 0.1.1              # l'écrit pour npm (package.json et son verrou) et PyPI
    python3 outils/version.py --etiquette v0.1.1 # la CI : l'étiquette dit-elle la version des paquets ?
    python3 outils/version.py --notes v0.1.1     # la section du CHANGELOG, pour la note de version GitHub

Le paquet PHP n'a pas de version dans composer.json : Packagist la lit dans
l'étiquette git (`v0.1.1`) de ce dépôt (docs/PUBLICATION.md).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
PACKAGE_JSON = RACINE / "js" / "package.json"
PACKAGE_LOCK = RACINE / "js" / "package-lock.json"
PYPROJECT = RACINE / "python" / "pyproject.toml"
CHANGELOG = RACINE / "CHANGELOG.md"
SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
LIGNE_PY = re.compile(r'^version = "([^"]+)"$', re.M)


def lire() -> tuple[str, str]:
    js = json.loads(PACKAGE_JSON.read_text(encoding="utf-8"))["version"]
    trouve = LIGNE_PY.search(PYPROJECT.read_text(encoding="utf-8"))
    return js, trouve.group(1) if trouve else "?"


def notes(version: str) -> str | None:
    """La section du CHANGELOG pour cette version, sans son titre ; None si elle manque."""
    texte = CHANGELOG.read_text(encoding="utf-8")
    trouve = re.search(rf"^## \[{re.escape(version)}\][^\n]*\n(.*?)(?=^## \[|\Z)", texte, re.M | re.S)
    return trouve.group(1).strip() if trouve else None


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "--etiquette":
        # La CI de publication : l'étiquette poussée doit dire la version des
        # paquets, et le CHANGELOG doit la raconter.
        js, py = lire()
        if not (js == py and sys.argv[2] == f"v{js}"):
            print(f"Étiquette {sys.argv[2]}, paquets : npm {js}, PyPI {py}. Rien ne part.", file=sys.stderr)
            return 1
        if not notes(js):
            print(f"CHANGELOG.md n'a pas de section « ## [{js}] ». Rien ne part.", file=sys.stderr)
            return 1
        print(js)
        return 0

    if len(sys.argv) == 3 and sys.argv[1] == "--notes":
        texte = notes(sys.argv[2].removeprefix("v"))
        if texte is None:
            print(f"CHANGELOG.md n'a pas de section pour {sys.argv[2]}.", file=sys.stderr)
            return 1
        print(texte)
        return 0

    if len(sys.argv) == 1:
        js, py = lire()
        if js != py:
            print(f"Les paquets divergent : npm {js}, PyPI {py}.", file=sys.stderr)
            return 1
        print(js)
        return 0

    nouvelle = sys.argv[1]
    if not SEMVER.match(nouvelle):
        print("Une version s'écrit MAJEUR.MINEUR.CORRECTIF, par exemple 0.1.1.", file=sys.stderr)
        return 2
    texte = PACKAGE_JSON.read_text(encoding="utf-8")
    PACKAGE_JSON.write_text(re.sub(r'^(  "version": )"[^"]+"', rf'\g<1>"{nouvelle}"', texte, count=1, flags=re.M), encoding="utf-8")
    verrou = json.loads(PACKAGE_LOCK.read_text(encoding="utf-8"))
    verrou["version"] = verrou["packages"][""]["version"] = nouvelle
    PACKAGE_LOCK.write_text(json.dumps(verrou, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    texte = PYPROJECT.read_text(encoding="utf-8")
    PYPROJECT.write_text(LIGNE_PY.sub(f'version = "{nouvelle}"', texte, count=1), encoding="utf-8")
    if lire() != (nouvelle, nouvelle):
        print("Écriture incomplète : relire js/package.json, js/package-lock.json et python/pyproject.toml.", file=sys.stderr)
        return 1
    print(f"Version {nouvelle} ; étiquette à poser : v{nouvelle}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
