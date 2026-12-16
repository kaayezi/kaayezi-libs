# AGENTS.md

[Français](#français) · [English](#english)

Pour **utiliser** un paquet, lisez son `llms.txt` ([index](llms.txt)). Ce
fichier-ci est pour **travailler dans ce dépôt**. · To **use** a package,
read its `llms.txt` ([index](llms.txt)). This file is for **working in this
repository**.

## Français

### Le dépôt

Cinq bibliothèques autonomes, la même réponse : `js/` (`kaayezi-phone`,
TypeScript compilé en ESM), `php/` (`kaayezi/phone`, son `composer.json` est
à la racine du dépôt), `python/` (`kaayezi-phone`), `rust/` (la caisse
`kaayezi-phone`) et `go/` (le module `github.com/kaayezi/kaayezi-libs/go`,
paquet `phone`). Et le serveur MCP,
`mcp/` (`kaayezi-mcp`, JavaScript tel quel, sans construction), posé sur
`kaayezi-phone` : il ne recode pas le moteur et en dépend à la même
version exacte. Ils ne partagent que :

- `conformite/` : les cas (saisie, réponse attendue) et les exports des pays
  fictifs `XA` (`+990`) et `XB` (`+997`). Une **copie** : ne pas la modifier.
- `donnees/` : les versions publiées du référentiel, recopiées dans chaque
  paquet par `outils/embarquer.py`. Ne pas les écrire à la main.
- `outils/` : les scripts des mainteneurs (version, embarquement, contrôles).

### Commandes

```bash
sh outils/tout_tester.sh          # tout : conformité, embarquement, doc des agents, cinq suites, serveur MCP
php php/tests/run.php             # PHP 8.1 ou plus, sans PHPUnit
cd js && node --test test/*.test.ts   # Node 22.18 ou plus lit le TypeScript tel quel
cd python && python3 -m unittest discover -s tests
cd rust && cargo test             # Rust 1.70 ou plus, sans dépendance
cd go && go test ./...            # Go 1.21 ou plus, bibliothèque standard
cd mcp && node --import ./test/resoudre.mjs --test test/*.test.mjs   # le serveur, sur les sources de js/
python3 outils/version.py         # la version de tous les paquets
```

Rien à installer pour tester. `npm ci` n'est utile que pour construire le
paquet npm (`npm pack`), ce que fait la CI.

### Règles

1. **Aucun pays dans le code** : ni code ISO réel, ni indicatif, ni nom
   d'opérateur, commentaires compris. Un test de chaque suite le refuse.
   Les exemples prennent `XA` ou `XB`.
2. **Un comportement = un cas de conformité.** Le cas se propose dans une
   issue ; la bibliothèque s'aligne, jamais l'inverse. Les cinq
   bibliothèques changent ensemble.
3. **Aucun vrai numéro**, nulle part (tests, exemples, issues, journaux).
4. **Aucune dépendance à l'exécution**, sauf celle du serveur MCP envers
   `kaayezi-phone` (même dépôt, même version). Aucune dépendance de
   développement sans l'accord des mainteneurs. Le serveur MCP n'écrit
   rien, ne journalise rien et n'appelle aucun réseau : un test le refuse.
5. **Les noms publics et les codes sont en anglais**, stables, jamais
   traduits. Une clé de réponse ou un code ajouté se documente dans les
   `llms.txt` des bibliothèques et du serveur MCP, et dans le catalogue
   d'`explain_result` (`mcp/src/catalogue.js`) ; `outils/verifier_docs.py`
   et les tests du serveur le contrôlent.
6. **Commits signés DCO** (`git commit -s`), un sujet par commit.
7. Aucun tiret cadratin ni demi-cadratin dans les textes.

## English

### The repository

Five standalone libraries, the same answer: `js/` (`kaayezi-phone`,
TypeScript compiled to ESM), `php/` (`kaayezi/phone`, its `composer.json` is
at the repository root), `python/` (`kaayezi-phone`), `rust/` (the
`kaayezi-phone` crate) and `go/` (the `github.com/kaayezi/kaayezi-libs/go`
module, package `phone`). And the MCP server, `mcp/`
(`kaayezi-mcp`, plain JavaScript, no build), built on `kaayezi-phone`: it
does not reimplement the engine and depends on it at the exact same
version. They only share:

- `conformite/`: the cases (input, expected answer) and the exports of the
  fictitious countries `XA` (`+990`) and `XB` (`+997`). A **copy**: do not
  edit it.
- `donnees/`: the published referential versions, copied into each package
  by `outils/embarquer.py`. Never write them by hand.
- `outils/`: the maintainers' scripts (version, embedding, checks).

### Commands

```bash
sh outils/tout_tester.sh          # everything: conformance, embedding, agent docs, five suites, MCP server
php php/tests/run.php             # PHP 8.1+, no PHPUnit
cd js && node --test test/*.test.ts   # Node 22.18+ reads TypeScript as is
cd python && python3 -m unittest discover -s tests
cd rust && cargo test             # Rust 1.70+, no dependency
cd go && go test ./...            # Go 1.21+, standard library
cd mcp && node --import ./test/resoudre.mjs --test test/*.test.mjs   # the server, on the js/ sources
python3 outils/version.py         # the version of every package
```

Nothing to install to test. `npm ci` is only needed to build the npm
package (`npm pack`), which CI does.

### Rules

1. **No country in the code**: no real ISO code, calling code or operator
   name, comments included. A test in each suite rejects it. Examples use
   `XA` or `XB`.
2. **One behavior = one conformance case.** The case is proposed in an
   issue; the library follows, never the other way round. The five
   libraries change together.
3. **No real phone number**, anywhere (tests, examples, issues, logs).
4. **No runtime dependency**, except the MCP server's on `kaayezi-phone`
   (same repository, same version). No development dependency without the
   maintainers' approval. The MCP server writes nothing, logs nothing and
   calls no network: a test rejects it.
5. **Public names and codes are in English**, stable, never translated. A
   new answer key or code is documented in the `llms.txt` of the libraries
   and the MCP server, and in the `explain_result` catalogue
   (`mcp/src/catalogue.js`); `outils/verifier_docs.py` and the server tests
   check it.
6. **DCO-signed commits** (`git commit -s`), one topic per commit.
7. No em dash or en dash in texts.
