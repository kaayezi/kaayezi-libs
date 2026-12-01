# Changelog

Les trois paquets (`@kaayezi/phone`, `kaayezi/phone`, `kaayezi-phone`)
partagent leur numéro de version. Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
versions : [SemVer](https://semver.org/lang/fr/). · The three packages share
their version number.

## [Non publié · Unreleased]

## [0.1.0] · non publiée · unreleased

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
