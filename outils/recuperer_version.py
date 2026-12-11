#!/usr/bin/env python3
"""Pose une version publiée du référentiel dans donnees/, empreinte vérifiée.

Trois origines possibles :

    # le dépôt local des versions de kaayezi-api (fichiers <PAYS>-<sha256>.json)
    python3 outils/recuperer_version.py --depot ../kaayezi-api/storage/app/referentiel --libelle "CM 2026.12.1"

    # l'API publique : GET /v1/versions/{label}, sans clé
    python3 outils/recuperer_version.py --api https://<hôte>/v1 --libelle "CM 2026.12.1" --sha256 <empreinte>

    # la graine compilée, en préversion seulement (paquets en 0.x)
    python3 outils/recuperer_version.py --graine ../kaayezi-api/conformite/exports/<PAYS>.json --libelle "<PAYS> 2026.11.0"

L'empreinte SHA-256 est celle du fichier, octet pour octet (ARCHITECTURE
section 5.1). Le script la calcule et la compare au nom du fichier (dépôt) ou
à l'ETag (API), et à --sha256 s'il est donné (obligatoire avec --api : on le
lit dans la console ou le journal de publication, pas dans la réponse qu'on
vérifie). Il refuse tout export qui n'est pas une publication (`origin` vaut
`seed` ou `fixture`), qui n'a pas le libellé demandé, ou que la bibliothèque
Python refuse de charger. Rien n'est écrit tant que tout n'est pas vérifié.

L'exception de la graine (`--graine`, accordée par Doumba Jean Calvain le
2026-12-11) : tant que les paquets sont en 0.x, une graine compilée
(`origin` vaut `seed`) s'embarque, pour que les bibliothèques servent avant
la première publication. Le manifeste garde son origine, et chaque paquet la
dit (`embeddedVersions()`). Un pays fictif (`fixture`) ne s'embarque jamais.

Ensuite : `python3 outils/embarquer.py` recopie donnees/ dans les trois paquets.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DONNEES = RACINE / "donnees"
sys.path.insert(0, str(RACINE / "python" / "src"))

from kaayezi_phone import InvalidExportError, Referential  # noqa: E402
from version import lire as lire_version  # noqa: E402

LIBELLE = re.compile(r"^([A-Z]{2}) \S+$")
SHA256 = re.compile(r"^[0-9a-f]{64}$")


class Refus(Exception):
    pass


def depuis_le_depot(dossier: Path, libelle: str, pays: str) -> tuple[bytes, str]:
    trouves = []
    for chemin in sorted(dossier.glob(f"{pays}-*.json")):
        sha = chemin.stem[len(pays) + 1:]
        if not SHA256.match(sha):
            continue
        contenu = chemin.read_bytes()
        try:
            version = json.loads(contenu).get("version")
        except ValueError:
            continue
        if version == libelle:
            trouves.append((contenu, sha))
    if not trouves:
        raise Refus(f"Aucun fichier {pays}-<sha256>.json de version « {libelle} » dans {dossier}.")
    if len(trouves) > 1:
        raise Refus(f"Plusieurs fichiers portent la version « {libelle} » : le dépôt est incohérent.")
    return trouves[0]


def depuis_l_api(base: str, libelle: str) -> tuple[bytes, str]:
    if not base.startswith("https://"):
        raise Refus("L'API se lit en HTTPS seulement.")
    adresse = base.rstrip("/") + "/versions/" + urllib.parse.quote(libelle, safe="")
    requete = urllib.request.Request(adresse, headers={"Accept": "application/json"})
    with urllib.request.urlopen(requete, timeout=30) as reponse:
        contenu = reponse.read()
        etag = (reponse.headers.get("ETag") or "").strip().removeprefix("W/").strip('"')
    if not SHA256.match(etag):
        raise Refus(f"Réponse sans ETag d'empreinte : « {etag} ».")
    return contenu, etag


def depuis_la_graine(fichier: Path) -> tuple[bytes, str]:
    if not lire_version()[0].startswith("0."):
        raise Refus("Une graine ne s'embarque que dans une préversion (0.x) : publier le pays d'abord.")
    contenu = fichier.read_bytes()
    return contenu, hashlib.sha256(contenu).hexdigest()


def verifier(contenu: bytes, annonce: str, attendu: str | None, libelle: str, pays: str,
             origine: str = "publication") -> dict:
    calcule = hashlib.sha256(contenu).hexdigest()
    if calcule != annonce:
        raise Refus(f"Empreinte calculée {calcule}, annoncée {annonce} : fichier altéré ou tronqué.")
    if attendu is not None and calcule != attendu:
        raise Refus(f"Empreinte calculée {calcule}, attendue {attendu}.")
    try:
        export = json.loads(contenu)
        Referential([export])
    except (ValueError, InvalidExportError) as erreur:
        raise Refus(f"Export illisible : {erreur}") from erreur
    if export.get("origin") != origine:
        raise Refus(f"Origine « {export.get('origin')} », attendue « {origine} » : jamais un pays fictif, "
                    "et la graine seulement par --graine.")
    if export.get("country") != pays or export.get("version") != libelle:
        raise Refus(f"L'export dit {export.get('country')} « {export.get('version')} », pas {pays} « {libelle} ».")
    if not isinstance(export.get("published_at"), str):
        raise Refus("published_at manque.")
    if export.get("license") != "CC-BY-4.0":
        raise Refus(f"Licence « {export.get('license')} » : les données embarquées sont sous CC BY 4.0.")
    return export


def poser(contenu: bytes, export: dict, sha: str) -> Path:
    pays = export["country"]
    fichier = DONNEES / f"{pays}.json"
    provisoire = fichier.with_suffix(".json.tmp")
    provisoire.write_bytes(contenu)
    provisoire.replace(fichier)

    chemin_manifeste = DONNEES / "manifest.json"
    manifeste = json.loads(chemin_manifeste.read_text(encoding="utf-8"))
    entrees = [e for e in manifeste["exports"] if e["country"] != pays]
    entrees.append({"country": pays, "version": export["version"], "sha256": sha,
                    "published_at": export["published_at"], "origin": export["origin"], "file": fichier.name})
    manifeste["exports"] = sorted(entrees, key=lambda e: e["country"])
    chemin_manifeste.write_text(json.dumps(manifeste, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return fichier


def main() -> int:
    parseur = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    origine = parseur.add_mutually_exclusive_group(required=True)
    origine.add_argument("--depot", type=Path, help="dossier des versions de kaayezi-api")
    origine.add_argument("--api", help="adresse de l'API, jusqu'à /v1 compris")
    origine.add_argument("--graine", type=Path, help="un export compilé de la graine (préversion 0.x seulement)")
    parseur.add_argument("--libelle", required=True, help="« CM 2026.12.1 »")
    parseur.add_argument("--sha256", help="l'empreinte attendue, lue ailleurs que dans la réponse")
    args = parseur.parse_args()

    trouve = LIBELLE.match(args.libelle)
    if not trouve:
        parseur.error("le libellé s'écrit « PAYS version », par exemple « CM 2026.12.1 »")
    pays = trouve.group(1)
    if args.api and not args.sha256:
        parseur.error("--sha256 est obligatoire avec --api")
    if args.sha256 and not SHA256.match(args.sha256):
        parseur.error("--sha256 : 64 caractères hexadécimaux en minuscules")

    try:
        if args.graine:
            contenu, annonce = depuis_la_graine(args.graine)
        elif args.depot:
            contenu, annonce = depuis_le_depot(args.depot, args.libelle, pays)
        else:
            contenu, annonce = depuis_l_api(args.api, args.libelle)
        export = verifier(contenu, annonce, args.sha256, args.libelle, pays, "seed" if args.graine else "publication")
        fichier = poser(contenu, export, annonce)
    except Refus as refus:
        print(f"Refusé : {refus}", file=sys.stderr)
        return 1
    print(f"{args.libelle} posée dans {fichier.relative_to(RACINE)} (sha256 {annonce}).")
    print("Suivant : python3 outils/embarquer.py, puis les trois suites de tests.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
