#!/usr/bin/env python3
"""Vérifie que conformite/ n'a pas divergé de sa source, kaayezi-api.

La source fait foi : les cas et les exports se corrigent là-bas, puis se
recopient ici octet pour octet. Ce script compare chaque fichier copié à son
original, et signale tout jeu de la source qui ne charge que des pays fictifs
(XA à XZ) sans avoir été copié. Les jeux qui chargent un vrai pays restent
dans la source : aucun export d'un vrai pays n'entre dans ce dépôt public
avant sa publication.

    python3 outils/verifier_conformite.py [--source ../kaayezi-api/conformite]

Sortie 0 : « zéro écart ». Sortie 1 : la liste des écarts.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent / "conformite"
SOURCE_PAR_DEFAUT = Path(__file__).resolve().parent.parent.parent / "kaayezi-api" / "conformite"
FICTIF = re.compile(r"^X[A-Z]$")


def empreinte(chemin: Path) -> str:
    return hashlib.sha256(chemin.read_bytes()).hexdigest()


def main() -> int:
    parseur = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parseur.add_argument("--source", type=Path,
                         default=Path(os.environ.get("KAAYEZI_CONFORMITE_SOURCE", SOURCE_PAR_DEFAUT)))
    source = parseur.parse_args().source.resolve()
    if not (source / "cas").is_dir():
        print(f"Source introuvable : {source}", file=sys.stderr)
        return 2

    ecarts: list[str] = []
    copies = sorted(p.relative_to(ICI) for p in ICI.glob("*/*.json"))
    for relatif in copies:
        original = source / relatif
        if not original.is_file():
            ecarts.append(f"{relatif} : absent de la source (supprimé là-bas ?)")
        elif empreinte(original) != empreinte(ICI / relatif):
            ecarts.append(f"{relatif} : diffère de la source")

    laisses: list[str] = []
    for jeu in sorted((source / "cas").glob("*.json")):
        pays = json.loads(jeu.read_text(encoding="utf-8")).get("exports", [])
        if all(FICTIF.match(p) for p in pays):
            for chemin in [Path("cas") / jeu.name, *(Path("exports") / f"{p}.json" for p in pays)]:
                if not (ICI / chemin).is_file():
                    ecarts.append(f"{chemin} : jeu fictif de la source, pas encore copié")
        else:
            laisses.append(f"{jeu.name} ({', '.join(pays)})")

    print(f"Source : {source}")
    print(f"Fichiers comparés : {len(copies)}")
    if laisses:
        print("Laissés dans la source (ils chargent un vrai pays) : " + " ; ".join(laisses))
    if ecarts:
        print(f"{len(ecarts)} écart(s) :")
        for ecart in ecarts:
            print(f"  - {ecart}")
        print("Recopier depuis la source, jamais l'inverse.")
        return 1
    print("Zéro écart.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
