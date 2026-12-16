#!/usr/bin/env python3
"""Vérifie que la doc des agents (llms.txt de chaque paquet) dit tout le code.

    python3 outils/verifier_docs.py

Chaque llms.txt (les cinq bibliothèques et le serveur MCP) doit citer chaque code de `reason`, de `warnings` et de
`confidence`, et chacune des seize clés de la réponse. Les codes se lisent
dans le code lui-même : les types `Reason` et `Warning` du paquet npm, la
constante CONFIDENCES du paquet Python. Une doc qui oublie un code ajouté
fait échouer la CI.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DOCS = [RACINE / "js" / "llms.txt", RACINE / "php" / "llms.txt", RACINE / "python" / "src" / "kaayezi_phone" / "llms.txt",
        RACINE / "rust" / "llms.txt", RACINE / "go" / "llms.txt", RACINE / "mcp" / "llms.txt"]
CLES = ["input", "valid", "reason", "country", "flag", "e164", "national", "display", "type", "range", "operator",
        "mobile_money", "ported", "suggestion", "warnings", "referential_version"]


def codes_du_type(source: str, nom: str) -> list[str]:
    trouve = re.search(rf"export type {nom} =(.*?);", source, re.S)
    if not trouve:
        raise SystemExit(f"Type {nom} introuvable dans js/src/index.ts.")
    return re.findall(r'"([A-Z_]+)"', trouve.group(1))


def main() -> int:
    ts = (RACINE / "js" / "src" / "index.ts").read_text(encoding="utf-8")
    py = (RACINE / "python" / "src" / "kaayezi_phone" / "__init__.py").read_text(encoding="utf-8")
    confiances = re.findall(r'"([a-z_]+)"', re.search(r"^CONFIDENCES = \((.*?)\)$", py, re.M).group(1))
    attendus = codes_du_type(ts, "Reason") + codes_du_type(ts, "Warning") + confiances + CLES
    manques = [(doc, code) for doc in DOCS for code in attendus if f"`{code}`" not in doc.read_text(encoding="utf-8")]
    for doc, code in manques:
        print(f"  {doc.relative_to(RACINE)} ne cite pas `{code}`")
    if manques:
        return 1
    print(f"Doc des agents complète : {len(attendus)} codes et clés, {len(DOCS)} paquets.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
