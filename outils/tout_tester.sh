#!/bin/sh
# Tout ce qu'une demande de fusion doit réussir, dans l'ordre : la conformité
# n'a pas divergé de sa source (si la source est là), les paquets embarquent
# bien donnees/, la doc des agents cite chaque code, puis les cinq suites
# et le serveur MCP (protocole, et conformité rejouée à travers lui).
# Rien à installer au-delà des langages : PHP 8.1 ou plus, Node 22.18 ou
# plus (il lit le TypeScript sans le compiler), Python 3.9 ou plus, Rust
# 1.70 ou plus (cargo), Go 1.21 ou plus. Aucun ne télécharge de dépendance.
#
#   sh outils/tout_tester.sh
#
# KAAYEZI_CONFORMITE=<dossier> rejoue un autre dossier de conformité ;
# KAAYEZI_PHP=<binaire> choisit le PHP (par défaut : php) ; CARGO_TARGET_DIR
# met les produits de Rust hors du dépôt (par défaut : rust/target, ignoré).
set -eu
cd "$(dirname "$0")/.."

if [ -d ../kaayezi-api/conformite ] || [ -n "${KAAYEZI_CONFORMITE_SOURCE:-}" ]; then
  python3 outils/verifier_conformite.py
else
  echo "Source de la conformité absente : divergence non vérifiée (normal hors du poste des mainteneurs)."
fi
python3 outils/embarquer.py --verifier
python3 outils/verifier_docs.py
python3 outils/verifier_paquet_php.py
echo "Version de tous les paquets : $(python3 outils/version.py)"

echo "--- PHP"
"${KAAYEZI_PHP:-php}" php/tests/run.php
echo "--- JavaScript"
(cd js && node --test test/*.test.ts)
echo "--- Python"
(cd python && python3 -m unittest discover -s tests)
echo "--- Rust"
(cd rust && cargo test --quiet --offline)
echo "--- Go"
(cd go && go vet ./... && go test ./...)
echo "--- Serveur MCP"
(cd mcp && node --import ./test/resoudre.mjs --test test/*.test.mjs)
echo "Tout est vert."
