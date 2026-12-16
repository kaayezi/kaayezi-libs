# Kaayezi · phone

[Français](#français) · [English](#english)

## Français

Valider, normaliser et classer un numéro de téléphone **hors ligne** :
type, opérateur, rail Mobile Money et confiance de la plage, avec le
référentiel ouvert de Kaayezi. Aucun appel réseau, aucune clé d'API, aucun
compte : le référentiel est dans le paquet.

| Langage | Installer | Documentation |
|---|---|---|
| JavaScript, TypeScript (Node 18 ou plus, navigateurs) | `npm install kaayezi-phone` | [`js/`](js/README.md) |
| PHP 8.1 ou plus | `composer require kaayezi/phone` | [`php/`](php/README.md) |
| Python 3.9 ou plus | `pip install kaayezi-phone` | [`python/`](python/README.md) |
| Rust 1.70 ou plus (à la prochaine version) | `cargo add kaayezi-phone` | [`rust/`](rust/README.md) |
| Go 1.21 ou plus (à la prochaine version) | `go get github.com/kaayezi/kaayezi-libs/go` | [`go/`](go/README.md) |

> **Préversion 0.1.0.** Chaque paquet embarque un seul pays, le Cameroun, dans
> la version `CM 2026.11.0` du référentiel, datée du 2026-11-24 : **la
> graine** (`origin: "seed"`), compilée depuis le plan de numérotation du
> régulateur, des bases publiques et deux observations de terrain, **avant
> toute vérification de terrain**. Sur ses 108 préfixes, aucun n'est
> `assigned` : 63 sont `regulator_only` (le plan du régulateur seul,
> plausible mais non confirmé), 32 `contested`, 11 `unassigned`, 2
> `observed`. Lisez `range.confidence` avant de vous fier à `operator`, et
> ne routez pas d'argent sur ce seul résultat. La forme de la réponse peut
> encore changer avant la 1.0 ; chaque version du référentiel que Kaayezi
> publiera arrivera par une nouvelle version des paquets.

Chaque bibliothèque est **autonome** : aucune dépendance à l'exécution,
aucun code partagé, ses propres données embarquées. Ils ne partagent que ce
dépôt, leur numéro de version et les jeux de conformité
([`conformite/`](conformite/)) que chacun doit réussir : à la même saisie,
les cinq rendent la même réponse, celle de l'API Kaayezi
(`POST /v1/numbers/lookup`).

**Pour les assistants et les agents d'IA** : le serveur MCP
[`kaayezi-mcp`](mcp/README.md) leur fait consulter le référentiel au lieu
de répondre de mémoire (`npx -y kaayezi-mcp`, stdio, sans clé ni compte,
posé sur `kaayezi-phone`).

**Pour les agents de code** : chaque paquet livre un `llms.txt`, la
référence complète de son API, de ses codes et de ses règles d'usage
([`llms.txt`](llms.txt) les indexe). Pour travailler dans ce dépôt :
[`AGENTS.md`](AGENTS.md).

### Ce que les paquets promettent

- **On ne dit que ce qu'on sait.** Chaque réponse porte sa version du
  référentiel (`referential_version`) et la confiance de la plage.
  `ported` vaut `null` hors ligne : seule une vérification réseau sait si un
  numéro a changé d'opérateur. Un ancien format reçoit une `suggestion`,
  jamais une correction silencieuse.
- **Le numéro ne fait que passer** : aucune écriture, aucun journal, aucun
  appel réseau pendant une recherche.
- **Le code ne connaît aucun pays.** Tout vient des données ; un test le
  vérifie dans chaque paquet.

### Contribuer

Le code se corrige par demande de fusion ([CONTRIBUTING](CONTRIBUTING.md)) ;
les données, jamais : par un signalement à Kaayezi. Tester tout le dépôt :

```bash
sh outils/tout_tester.sh
```

Code sous licence MIT ([`LICENSE`](LICENSE)), données sous CC BY 4.0
([`donnees/LICENSE`](donnees/LICENSE)). Historique :
[`CHANGELOG.md`](CHANGELOG.md).

## English

Validate, normalize and classify a phone number **offline**: type,
operator, Mobile Money rail and range confidence, from the Kaayezi open
referential. No network call, no API key, no account: the referential is in
the package.

| Language | Install | Documentation |
|---|---|---|
| JavaScript, TypeScript (Node 18+, browsers) | `npm install kaayezi-phone` | [`js/`](js/README.md) |
| PHP 8.1+ | `composer require kaayezi/phone` | [`php/`](php/README.md) |
| Python 3.9+ | `pip install kaayezi-phone` | [`python/`](python/README.md) |
| Rust 1.70+ (next release) | `cargo add kaayezi-phone` | [`rust/`](rust/README.md) |
| Go 1.21+ (next release) | `go get github.com/kaayezi/kaayezi-libs/go` | [`go/`](go/README.md) |

> **Preview 0.1.0.** Each package embeds a single country, Cameroon, in
> referential version `CM 2026.11.0`, dated 2026-11-24: **the seed**
> (`origin: "seed"`), compiled from the regulator's numbering plan, public
> databases and two field observations, **before any field verification**.
> Of its 108 prefixes, none is `assigned`: 63 are `regulator_only` (the
> regulator's plan only: plausible, not confirmed), 32 `contested`, 11
> `unassigned`, 2 `observed`. Read `range.confidence` before trusting
> `operator`, and do not route money on this result alone. The answer shape
> may still change before 1.0; every referential version Kaayezi publishes
> will arrive in a new release of the packages.

Each library is **standalone**: no runtime dependency, no shared code, its
own embedded data. They only share this repository, their version number
and the conformance sets ([`conformite/`](conformite/)) each must pass: given
the same input, all five return the same answer, the one of the Kaayezi API
(`POST /v1/numbers/lookup`).

**For AI assistants and agents**: the MCP server
[`kaayezi-mcp`](mcp/README.md) lets them look the referential up instead of
answering from memory (`npx -y kaayezi-mcp`, stdio, no key, no account,
built on `kaayezi-phone`).

**For coding agents**: each package ships an `llms.txt`, the complete
reference of its API, codes and usage rules ([`llms.txt`](llms.txt) indexes
them). To work in this repository: [`AGENTS.md`](AGENTS.md).

### What the packages promise

- **We only say what we know.** Every answer carries its referential
  version (`referential_version`) and the range confidence. `ported` is
  `null` offline: only a network check knows whether a number changed
  operator. A legacy format gets a `suggestion`, never a silent correction.
- **The number only passes through**: no write, no log, no network call
  during a lookup.
- **The code knows no country.** Everything comes from the data; a test
  checks it in every package.

### Contributing

Code is fixed through pull requests ([CONTRIBUTING](CONTRIBUTING.md)); data
never is: report it to Kaayezi. Test the whole repository:

```bash
sh outils/tout_tester.sh
```

Code under the MIT License ([`LICENSE`](LICENSE)), data under CC BY 4.0
([`donnees/LICENSE`](donnees/LICENSE)). History:
[`CHANGELOG.md`](CHANGELOG.md).
