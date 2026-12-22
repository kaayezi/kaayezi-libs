# Changelog

Les paquets (`kaayezi-phone` sur npm, PyPI et crates.io, `kaayezi/phone` sur
Packagist, le module Go `github.com/kaayezi/kaayezi-libs/go`, et le serveur
MCP `kaayezi-mcp`) partagent leur numéro de version. Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
versions : [SemVer](https://semver.org/lang/fr/). · The packages share
their version number.

## [Non publié · Unreleased]

### Ajouté · Added

- La bibliothèque Rust, la caisse `kaayezi-phone` (Rust 1.70 ou plus, sans
  dépendance, sans `unsafe`) : `lookup`, `Referential`, `embedded_versions`,
  la réponse typée (`LookupResult`, codes en énumérations) et
  `LookupResult::to_json()` aux clés de l'API. · The Rust library, the
  `kaayezi-phone` crate (Rust 1.70+, no dependency, no `unsafe`).
- Comme la bibliothèque Go, elle rejoue les jeux de conformité, embarque la
  graine `CM 2026.11.0` et refuse un export dont le `momo_rail` n'est ni une
  chaîne ni null. · Like the Go library, it replays the conformance sets,
  embeds the seed, and refuses an export whose `momo_rail` is neither a
  string nor null.

### Corrigé · Fixed

- Go : lancés hors du dépôt (`go test all` chez qui installe le module), les
  deux tests qui lisent les cas de conformité se sautent au lieu d'échouer. ·
  Go: outside the repository, the two tests that read the conformance cases
  are skipped instead of failing.

## [0.1.0, Go] · 2026-12-22 (`go/v0.1.0`)

Le même numéro et la même graine que la 0.1.0 des autres paquets, sur un
commit plus récent. · Same number and same seed as the other packages'
0.1.0, on a later commit.

### Ajouté · Added

- La bibliothèque Go, le module `github.com/kaayezi/kaayezi-libs/go`, paquet
  `phone` (Go 1.21 ou plus, bibliothèque standard seulement) : `Lookup`,
  `New`, `FromFiles`, `EmbeddedVersions`, et `json.Marshal` de la réponse aux
  clés de l'API. · The Go library, module
  `github.com/kaayezi/kaayezi-libs/go`, package `phone` (Go 1.21+, standard
  library only).
- Elle rejoue les jeux de conformité et embarque la même graine
  `CM 2026.11.0` que les autres paquets. Typée, elle refuse un export dont
  le `momo_rail` n'est ni une chaîne ni null, que PHP, TypeScript et Python
  recopient tel quel. · It replays the conformance sets and embeds the same
  seed; being typed, it refuses an export whose `momo_rail` is neither a
  string nor null.

## [0.1.0] · 2026-12-16

### Ajouté · Added

- `lookup(number, country)` hors ligne, avec les clés de
  `POST /v1/numbers/lookup` dans le même ordre, en TypeScript (ESM, Node 18
  ou plus), PHP 8.1 ou plus et Python 3.9 ou plus, sans dépendance. ·
  Offline `lookup(number, country)` with the keys of
  `POST /v1/numbers/lookup`, in TypeScript, PHP and Python, no dependency.
- `Referential` pour charger ses propres exports (format 1). · `Referential`
  to load your own exports (format 1).
- Un `llms.txt` dans chaque paquet pour les agents de code. · An `llms.txt`
  in each package for coding agents.
- `kaayezi-mcp`, le serveur MCP sur stdio (`npx -y kaayezi-mcp`) : les
  outils `lookup_number`, `list_countries` et `explain_result`, la
  ressource `llms.txt`, les révisions 2026-07-28 et 2025-11-25 (et
  précédentes) de MCP, aucune dépendance hors `kaayezi-phone`. · The MCP
  server on stdio: three tools, its `llms.txt` as a resource, MCP
  revisions 2026-07-28 and 2025-11-25 (and earlier), no dependency but
  `kaayezi-phone`.
- **Préversion** : les paquets embarquent la graine camerounaise
  `CM 2026.11.0` (datée du 2026-11-24, `origin: "seed"`), avant toute
  vérification de terrain ; aucun préfixe n'y est `assigned`. L'origine se
  lit dans les versions embarquées (`origin`), et le serveur MCP rend
  l'avis `PREVIEW_DATA`. · **Preview**: the packages embed the Cameroonian
  seed `CM 2026.11.0` (dated 2026-11-24, `origin: "seed"`), before any field
  verification; no prefix is `assigned`. The embedded versions carry
  `origin`, and the MCP server returns the `PREVIEW_DATA` notice.
- Sur npm, les paquets sont sans portée : `kaayezi-phone` et `kaayezi-mcp`.
  · On npm, the packages are unscoped: `kaayezi-phone` and `kaayezi-mcp`.
