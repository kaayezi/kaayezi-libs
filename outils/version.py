#!/usr/bin/env python3
"""Donne ou change la version des paquets, la même pour les trois.

    python3 outils/version.py            # affiche la version, et refuse si les paquets divergent
    python3 outils/version.py 0.1.1      # l'écrit dans js/package.json et python/pyproject.toml

Le paquet PHP n'a pas de version dans son composer.json : Packagist la lit
dans l'étiquette git (`v0.1.1`) du dépôt divisé (docs/PUBLICATION.md).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
PACKAGE_JSON = RACINE / "js" / "package.json"
PYPROJECT = RACINE / "python" / "pyproject.toml"
SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
LIGNE_PY = re.compile(r'^version = "([^"]+)"$', re.M)


def lire() -> tuple[str, str]:
    js = json.loads(PACKAGE_JSON.read_text(encoding="utf-8"))["version"]
    trouve = LIGNE_PY.search(PYPROJECT.read_text(encoding="utf-8"))
    return js, trouve.group(1) if trouve else "?"


def main() -> int:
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
    texte = PYPROJECT.read_text(encoding="utf-8")
    PYPROJECT.write_text(LIGNE_PY.sub(f'version = "{nouvelle}"', texte, count=1), encoding="utf-8")
    if lire() != (nouvelle, nouvelle):
        print("Écriture incomplète : relire js/package.json et python/pyproject.toml.", file=sys.stderr)
        return 1
    print(f"Version {nouvelle} ; étiquette à poser : v{nouvelle}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
