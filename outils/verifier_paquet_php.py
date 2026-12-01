#!/usr/bin/env python3
"""Vérifie ce que Packagist livrera du paquet PHP.

    python3 outils/verifier_paquet_php.py

Composer télécharge l'archive git de l'étiquette (`git archive`), moins ce
que .gitattributes marque `export-ignore`. Ce script refait ce tri sur les
fichiers du dépôt : l'archive doit porter le code, les données, la doc et
les licences, et rien d'autre (ni JavaScript, ni Python, ni tests).
"""

from __future__ import annotations

import io
import os
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
REQUIS = ["composer.json", "LICENSE", "README.md", "php/README.md", "php/llms.txt", "php/src/Referential.php",
          "php/donnees/manifest.json", "php/donnees/LICENSE"]
PERMIS = ("composer.json", "LICENSE", "README.md", "php/README.md", "php/llms.txt", "php/src/", "php/donnees/")


def livres() -> list[str]:
    """Le contenu de `git archive` pour l'arbre de travail tel qu'il est, commité ou non.

    L'arbre passe par un index jetable : ni l'index du dépôt ni l'historique
    ne bougent.
    """
    with tempfile.TemporaryDirectory() as dossier:
        env = {**os.environ, "GIT_INDEX_FILE": str(Path(dossier) / "index")}
        subprocess.run(["git", "add", "--all", "."], cwd=RACINE, env=env, check=True)
        arbre = subprocess.run(["git", "write-tree"], cwd=RACINE, env=env, check=True, capture_output=True,
                               text=True).stdout.strip()
    archive = subprocess.run(["git", "archive", "--format=tar", arbre], cwd=RACINE, check=True,
                             capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        return sorted(m.name for m in tar.getmembers() if m.isfile())


def main() -> int:
    contenu = livres()
    manquants = [f for f in REQUIS if f not in contenu]
    en_trop = [f for f in contenu if not f.startswith(PERMIS)]
    for f in manquants:
        print(f"  manque : {f}")
    for f in en_trop:
        print(f"  en trop : {f}")
    if manquants or en_trop:
        print("L'archive du paquet PHP est fausse : relire .gitattributes.")
        return 1
    print(f"Paquet PHP : {len(contenu)} fichiers livrés, rien de trop.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
