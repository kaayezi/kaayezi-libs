"""Les tests de kaayezi-phone, avec la seule bibliothèque standard
(``python3 -m unittest discover -s tests``) : chaque cas de
conformite/cas/*.json, l'ordre des clés, la neutralité du code, la syntaxe de
Python 3.9 et les données embarquées.

KAAYEZI_CONFORMITE désigne un autre dossier de conformité (un jeu plus
complet tenu par les mainteneurs, par exemple) ; un jeu dont un export manque est sauté, et dit.
"""

import ast
import hashlib
import json
import os
import re
import sys
import unittest
from pathlib import Path

ICI = Path(__file__).resolve().parent
# KAAYEZI_PAQUET_INSTALLE=1 : on teste le paquet installé (la roue construite
# par la CI), pas les sources.
INSTALLE = bool(os.environ.get("KAAYEZI_PAQUET_INSTALLE"))
if not INSTALLE:
    sys.path.insert(0, str(ICI.parent / "src"))

import kaayezi_phone  # noqa: E402
from kaayezi_phone import InvalidExportError, Referential, embedded, embedded_versions  # noqa: E402

SOURCES = Path(kaayezi_phone.__file__).resolve().parent

DOSSIER = Path(os.environ.get("KAAYEZI_CONFORMITE", ICI.parent.parent / "conformite"))


class Conformite(unittest.TestCase):
    def test_chaque_cas_rend_la_reponse_attendue(self):
        joues = 0
        for fichier in sorted((DOSSIER / "cas").glob("*.json")):
            jeu = json.loads(fichier.read_text(encoding="utf-8"))
            chemins = [DOSSIER / "exports" / f"{p}.json" for p in jeu["exports"]]
            manquants = [c.name for c in chemins if not c.is_file()]
            if manquants:
                print(f"\n  sauté : {fichier.name} (export absent : {', '.join(manquants)})", file=sys.stderr)
                continue
            referentiel = Referential.from_files(chemins)
            for cas in jeu["cases"]:
                joues += 1
                with self.subTest(f"{fichier.stem} · {cas['id']}"):
                    reponse = referentiel.lookup(cas["input"], cas["country"])
                    self.assertEqual(reponse["input"], cas["input"])
                    for cle, attendu in cas["expect"].items():
                        self.assertIn(cle, reponse)
                        self.assertEqual(reponse[cle], attendu, f"clé « {cle} »")
                        # assertEqual confond True et 1 : le type aussi doit être celui du JSON.
                        self.assertIs(type(reponse[cle]), type(attendu), f"type de « {cle} »")
        self.assertGreater(joues, 0, "aucun cas de conformité rejoué")
        print(f"\n  {joues} cas de conformité rejoués", file=sys.stderr)

    def test_la_reponse_a_toujours_les_memes_cles(self):
        xa = Referential.from_files([DOSSIER / "exports" / "XA.json"])
        cles = ["input", "valid", "reason", "country", "flag", "e164", "national", "display", "type", "range",
                "operator", "mobile_money", "ported", "suggestion", "warnings", "referential_version"]
        for saisie in ["70000000", "", "30000000", "abc", "+1"]:
            self.assertEqual(list(xa.lookup(saisie, "XA")), cles, saisie)

    def test_un_export_invalide_est_refuse(self):
        for document in ['{"format": 2}', "[]", "pas du json"]:
            with self.assertRaises(InvalidExportError, msg=document):
                Referential([document])


class Code(unittest.TestCase):
    def test_on_teste_bien_ce_qu_on_croit_tester(self):
        dans_les_sources = (ICI.parent / "src").resolve() in SOURCES.parents
        self.assertEqual(dans_les_sources, not INSTALLE, f"kaayezi_phone chargé depuis {SOURCES}")

    def test_le_code_ne_nomme_aucun_pays(self):
        interdits = re.compile(r"\b(CM|237|camtel|mtn|orange|nexttel|viettel|MOMO|cameroun|cameroon)\b", re.I)
        for fichier in SOURCES.glob("*.py"):
            trouve = interdits.search(fichier.read_text(encoding="utf-8"))
            self.assertIsNone(trouve, f"{fichier.name} contient « {trouve and trouve.group(0)} »")

    def test_la_syntaxe_reste_celle_de_python_3_9(self):
        for fichier in SOURCES.glob("*.py"):
            ast.parse(fichier.read_text(encoding="utf-8"), str(fichier), feature_version=(3, 9))


class Donnees(unittest.TestCase):
    def test_le_paquet_porte_ses_types_sa_doc_et_ses_licences(self):
        for nom in ["py.typed", "llms.txt", "donnees/manifest.json", "donnees/LICENSE"]:
            self.assertTrue((SOURCES / nom).is_file(), nom)

    def test_les_donnees_embarquees_ont_leur_empreinte_et_se_chargent(self):
        manifeste = json.loads((SOURCES / "donnees" / "manifest.json").read_text(encoding="utf-8"))
        for entree in manifeste["exports"]:
            contenu = (SOURCES / "donnees" / entree["file"]).read_bytes()
            self.assertEqual(hashlib.sha256(contenu).hexdigest(), entree["sha256"], entree["file"])
        self.assertEqual(len(embedded().countries()), len(manifeste["exports"]))
        self.assertEqual([v["version"] for v in embedded_versions()], [e["version"] for e in manifeste["exports"]])


if __name__ == "__main__":
    unittest.main()
