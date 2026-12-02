# Contribuer · Contributing

[Français](#français) · [English](#english)

## Français

Merci de vouloir aider. Deux choses vivent ici, et elles ne se contribuent
pas de la même façon : **le code** (par demande de fusion) et **les données**
(jamais par demande de fusion).

### 1. Le code : par demande de fusion signée

Corrections, performance, documentation, une nouvelle langue de
programmation : ouvrez une demande de fusion. Pour un changement de
comportement, ouvrez d'abord une issue : la réponse attendue se décide dans
les jeux de conformité, pas dans une bibliothèque.

**Chaque commit est signé selon le DCO** (Developer Certificate of Origin,
version 1.1, <https://developercertificate.org>) : en signant, vous certifiez
avoir le droit de proposer ce code sous la licence du projet.

```bash
git commit -s -m "Python : ..."
```

`-s` ajoute la ligne `Signed-off-by: Votre Nom <votre@adresse>`. Un commit
sans elle n'est pas fusionné ; `git commit --amend -s` ou
`git rebase --signoff main` répare les commits déjà faits.

### 2. La conformité, examen d'entrée

Une demande de fusion est examinée quand ceci est vert :

```bash
sh outils/tout_tester.sh
```

Les suites (les trois bibliothèques et le serveur MCP) rejouent **tous** les cas de [`conformite/`](conformite/).
Un cas qui échoue est un bogue de la bibliothèque, jamais un cas à
assouplir. Ce dossier est une **copie** : la source fait foi chez les
mainteneurs, et une demande de fusion qui le modifie est refusée. Un cas
manquant se propose dans une issue, avec un numéro fabriqué.

### 3. Les règles du code

- **Aucun pays dans le code** : ni préfixe, ni indicatif, ni nom
  d'opérateur, ni `if` de pays. Un test le vérifie dans chaque langage ;
  tout vient de l'export.
- **Aucune dépendance à l'exécution.** Aucune dépendance de développement
  sans l'accord des mainteneurs, demandé dans l'issue avec le nom, la
  version, la licence et la taille.
- **Aucun vrai numéro**, nulle part : ni dans les tests, ni dans les
  exemples, ni dans les issues, ni dans un journal. Les exemples viennent
  des pays fictifs (`+990`, `+997`) ou de numéros fabriqués (un préfixe
  suivi de zéros).
- **Le numéro ne fait que passer** : une recherche n'écrit rien, ne journalise
  rien, n'appelle aucun réseau.
- Les noms publics et les codes (`reason`, `warnings`, clés de la réponse)
  sont en anglais et ne se traduisent jamais ; les commentaires, en français
  ou en anglais.

### 4. Une nouvelle langue de programmation

Elle est **acceptée dès qu'elle réussit les cas**. Ce qu'on attend :

1. un dossier à son nom (`go/`, `ruby/`, `dart/`...) ;
2. le moteur recopié depuis l'une des trois bibliothèques, sans dépendance
   à l'exécution ;
3. des tests, avec l'outil standard du langage, qui rejouent tous les
   fichiers de `conformite/cas/`, vérifient l'ordre des clés de la réponse,
   la neutralité du code (la même expression que les trois autres) et le
   chargement des données embarquées ;
4. une ligne dans `outils/tout_tester.sh`, dans le copieur
   `outils/embarquer.py`, dans `outils/verifier_docs.py` et dans la CI
   (`.github/workflows/ci.yml`) ;
5. un README en français et en anglais, et un `llms.txt` livré avec le
   paquet, sur le modèle des trois autres.

La publication dans un registre se fait au nom de l'organisation, par les
mainteneurs.

### 5. Les données : jamais par demande de fusion

`donnees/` et les copies embarquées dans les paquets viennent d'une version
publiée du référentiel, vérifiée par son empreinte : aucune main ne les
écrit, et une demande de fusion qui les touche est refusée. Pour corriger une
donnée :

- **Signaler** : `POST /v1/reports` (avec une clé d'API gratuite) dit qu'un
  préfixe appartient à un autre opérateur, avec la façon dont vous le savez.
  Le signalement garde la plage, jamais le numéro. Un mainteneur le confirme
  ou l'écarte, et la correction part dans la publication suivante.
- **Devenir correspondant d'un pays** : un développeur du pays reçoit le
  rôle « proposer » sur ce pays dans la console du référentiel, saisit le
  plan de numérotation et ses preuves, et un mainteneur relit avant de
  publier. Demandez-le dans une issue.

### 6. Les versions

Les mainteneurs publient. Chaque publication du référentiel donne une
version de chaque paquet ([`docs/PUBLICATION.md`](docs/PUBLICATION.md)).

En participant, vous acceptez le [code de conduite](CODE_OF_CONDUCT.md).

## English

Thank you for helping. Two things live here, and they are not contributed
the same way: **code** (through pull requests) and **data** (never through
pull requests).

### 1. Code: through signed pull requests

Fixes, performance, documentation, a new programming language: open a pull
request. For a behavior change, open an issue first: the expected answer is
decided in the conformance sets, not in one library.

**Every commit is signed off under the DCO** (Developer Certificate of
Origin, version 1.1, <https://developercertificate.org>): by signing off,
you certify that you have the right to submit this code under the project
license.

```bash
git commit -s -m "Python: ..."
```

`-s` adds the line `Signed-off-by: Your Name <your@address>`. A commit
without it is not merged; `git commit --amend -s` or
`git rebase --signoff main` fixes existing commits.

### 2. Conformance as the entrance exam

A pull request is reviewed once this is green:

```bash
sh outils/tout_tester.sh
```

The suites (the three libraries and the MCP server) replay **every** case of [`conformite/`](conformite/). A
failing case is a library bug, never a case to relax. This folder is a
**copy**: the source of truth lives with the maintainers, and a pull request
that edits it is refused. Propose a missing case in an issue, with a
fabricated number.

### 3. Code rules

- **No country in the code**: no prefix, calling code, operator name or
  country `if`. A test checks it in every language; everything comes from
  the export.
- **No runtime dependency.** No development dependency without the
  maintainers' agreement, asked in the issue with name, version, license and
  size.
- **No real phone number**, anywhere: not in tests, examples, issues or
  logs. Examples come from the fictitious countries (`+990`, `+997`) or from
  fabricated numbers (a prefix followed by zeros).
- **The number only passes through**: a lookup writes nothing, logs
  nothing, calls no network.
- Public names and codes (`reason`, `warnings`, answer keys) are in English
  and never translated; comments in French or English.

### 4. A new programming language

It is **accepted as soon as it passes the cases**. What we expect:

1. a folder named after it (`go/`, `ruby/`, `dart/`...);
2. the engine ported from one of the three libraries, with no runtime
   dependency;
3. tests, with the language's standard tool, that replay every file of
   `conformite/cas/`, check the key order of the answer, the neutrality of
   the code (the same expression as the other three) and the loading of the
   embedded data;
4. a line in `outils/tout_tester.sh`, in the copier `outils/embarquer.py`, in
   `outils/verifier_docs.py` and in CI (`.github/workflows/ci.yml`);
5. a README in French and English, and an `llms.txt` shipped with the
   package, modeled on the other three.

Publishing to a registry is done under the organization, by the
maintainers.

### 5. Data: never through pull requests

`donnees/` and the copies embedded in the packages come from a published
version of the referential, checked against its fingerprint: no hand writes
them, and a pull request that touches them is refused. To correct data:

- **Report**: `POST /v1/reports` (with a free API key) says that a prefix
  belongs to another operator, with how you know it. The report keeps the
  range, never the number. A maintainer confirms or dismisses it, and the
  fix ships in the next publication.
- **Become a country correspondent**: a developer from the country gets
  the "propose" role on that country in the referential console, enters
  the numbering plan and its evidence, and a maintainer reviews before
  publishing. Ask for it in an issue.

### 6. Releases

Maintainers release. Every publication of the referential gives a release
of every package ([`docs/PUBLICATION.md`](docs/PUBLICATION.md)).

By taking part, you accept the [code of conduct](CODE_OF_CONDUCT.md).
