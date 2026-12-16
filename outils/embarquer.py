#!/usr/bin/env python3
"""Recopie donnees/ et les licences dans les cinq bibliothèques, ou vérifie qu'elles sont à jour.

    python3 outils/embarquer.py             # recopie
    python3 outils/embarquer.py --verifier  # contrôle seulement (sortie 1 si un paquet a dérivé)

donnees/ est la seule source. Chaque paquet en reçoit une copie qui voyage
avec lui : php/donnees/, python/src/kaayezi_phone/donnees/, rust/donnees/ et
go/phone/donnees/ reçoivent les fichiers tels quels ; js/donnees/index.js les
reçoit en module ESM, pour se charger partout (Node, navigateur, empaqueteur)
sans lire de fichier. Rust les inclut à la compilation par
rust/donnees/embarque.rs, écrit ici ; Go par `//go:embed donnees`, qui n'a
besoin d'aucun fichier généré.

Avant toute copie, chaque export est revérifié : empreinte du manifeste,
origine `publication`, chargement par la bibliothèque Python. Un pays fictif
n'entre jamais dans un paquet ; une graine (`seed`) seulement tant que les
paquets sont en 0.x (exception accordée le 2026-12-11, voir
outils/recuperer_version.py).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DONNEES = RACINE / "donnees"
sys.path.insert(0, str(RACINE / "python" / "src"))

from kaayezi_phone import Referential  # noqa: E402
from version import lire as lire_version  # noqa: E402

COPIES = [RACINE / "php" / "donnees", RACINE / "python" / "src" / "kaayezi_phone" / "donnees",
          RACINE / "rust" / "donnees", RACINE / "go" / "phone" / "donnees"]
MODULE_JS = RACINE / "js" / "donnees" / "index.js"
MODULE_RUST = RACINE / "rust" / "donnees" / "embarque.rs"


def lire_et_verifier() -> tuple[dict, dict[str, bytes]]:
    manifeste = json.loads((DONNEES / "manifest.json").read_text(encoding="utf-8"))
    preversion = lire_version()[0].startswith("0.")
    fichiers: dict[str, bytes] = {}
    documents = []
    for entree in manifeste["exports"]:
        contenu = (DONNEES / entree["file"]).read_bytes()
        if hashlib.sha256(contenu).hexdigest() != entree["sha256"]:
            raise SystemExit(f"{entree['file']} : l'empreinte ne correspond pas au manifeste.")
        export = json.loads(contenu)
        origine = export.get("origin")
        if origine != "publication" and not (origine == "seed" and preversion):
            raise SystemExit(f"{entree['file']} : origine « {origine} », seule une publication s'embarque "
                             "(une graine, en préversion 0.x seulement).")
        if entree.get("origin") != origine:
            raise SystemExit(f"{entree['file']} : le manifeste ne dit pas l'origine du fichier.")
        if export.get("version") != entree["version"] or export.get("country") != entree["country"]:
            raise SystemExit(f"{entree['file']} : le manifeste ne dit pas la même version que le fichier.")
        fichiers[entree["file"]] = contenu
        documents.append(export)
    Referential(documents)
    return manifeste, fichiers


def attendus(manifeste: dict, fichiers: dict[str, bytes]) -> dict[Path, bytes]:
    texte_manifeste = (DONNEES / "manifest.json").read_bytes()
    licence = (DONNEES / "LICENSE").read_bytes()
    sortie: dict[Path, bytes] = {}
    for dossier in COPIES:
        sortie[dossier / "manifest.json"] = texte_manifeste
        sortie[dossier / "LICENSE"] = licence
        for nom, contenu in fichiers.items():
            sortie[dossier / nom] = contenu

    documents = ",\n".join(json.dumps(json.loads(c), ensure_ascii=False, indent=2) for c in fichiers.values())
    sortie[MODULE_JS] = (
        "// Généré par outils/embarquer.py depuis donnees/ : ne pas modifier à la main.\n"
        "// Données sous CC BY 4.0 (donnees/LICENSE) ; empreintes : celles des fichiers de donnees/.\n"
        f"export const manifest = {json.dumps(manifeste, ensure_ascii=False, indent=2)};\n"
        f"export const documents = [{documents}];\n"
    ).encode("utf-8")
    sortie[MODULE_JS.parent / "LICENSE"] = licence
    inclusions = "".join(f'    include_str!("{nom}"),\n' for nom in fichiers)
    sortie[MODULE_RUST] = (
        "// Généré par outils/embarquer.py depuis donnees/ : ne pas modifier à la main.\n"
        "// Données sous CC BY 4.0 (LICENSE de ce dossier) ; empreintes : celles des fichiers de donnees/.\n"
        "\n"
        "/// Le manifeste des versions embarquées.\n"
        'pub(crate) const MANIFEST: &str = include_str!("manifest.json");\n'
        "\n"
        "/// Les exports embarqués, dans l'ordre du manifeste.\n"
        f"pub(crate) const EXPORTS: &[&str] = &[\n{inclusions}];\n"
    ).encode("utf-8")
    # La licence MIT du code voyage aussi avec chaque paquet : les registres la
    # lisent à sa racine. Le paquet PHP est la racine du dépôt (composer.json) :
    # il porte déjà LICENSE. Le module Go a sa racine dans go/.
    code = (RACINE / "LICENSE").read_bytes()
    for paquet in ("js", "python", "rust", "go"):
        sortie[RACINE / paquet / "LICENSE"] = code
    return sortie


def en_trop(attendu: dict[Path, bytes]) -> list[Path]:
    """Les exports d'une version retirée, restés dans une copie."""
    return [p for dossier in COPIES for p in dossier.glob("*.json") if p not in attendu]


def main() -> int:
    parseur = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parseur.add_argument("--verifier", action="store_true", help="contrôler sans rien écrire")
    verifier = parseur.parse_args().verifier

    manifeste, fichiers = lire_et_verifier()
    attendu = attendus(manifeste, fichiers)
    differents = [p for p, c in attendu.items() if not p.is_file() or p.read_bytes() != c]
    superflus = en_trop(attendu)

    if verifier:
        for chemin in differents:
            print(f"  à recopier : {chemin.relative_to(RACINE)}")
        for chemin in superflus:
            print(f"  en trop : {chemin.relative_to(RACINE)}")
        if differents or superflus:
            print("Les paquets ont dérivé de donnees/ : python3 outils/embarquer.py")
            return 1
        print(f"Paquets à jour : {len(fichiers)} export(s) embarqué(s).")
        return 0

    for chemin in differents:
        chemin.parent.mkdir(parents=True, exist_ok=True)
        chemin.write_bytes(attendu[chemin])
    for chemin in superflus:
        chemin.unlink()
    versions = ", ".join(e["version"] for e in manifeste["exports"]) or "aucune version"
    print(f"Embarqué : {versions} ({len(differents)} fichier(s) écrit(s), {len(superflus)} retiré(s)).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
