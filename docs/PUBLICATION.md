# Publier les trois paquets

> Pour les mainteneurs. **Rien de ce qui suit n'a été exécuté** : aucun
> compte, aucun dépôt distant, aucune publication n'existe au 2026-12-01.
> Ce document dit comment faire le jour venu, et comment chaque publication
> du référentiel deviendra une version des paquets.

## 1. Ce qui doit exister d'abord

Doumba Jean Calvain crée lui-même chaque compte ; les noms étaient libres le
2026-12-01, à revérifier le jour même.

| Quoi | Où | Pour quoi |
|---|---|---|
| L'organisation `kaayezi` | GitHub | Héberger `kaayezi/kaayezi-libs` (ce dépôt, public) et `kaayezi/phone-php` (le dépôt divisé que lit Packagist, section 4) |
| L'organisation `kaayezi` | npm | La portée `@kaayezi` du paquet `@kaayezi/phone` |
| Un compte, puis un éditeur de confiance en attente pour `kaayezi-phone` | PyPI | Publier depuis GitHub Actions sans jeton (section 5) |
| Un compte relié à GitHub | Packagist | Déclarer `kaayezi/phone` depuis `kaayezi/phone-php` |
| Une adresse de contact | le domaine, une fois acheté | Le code de conduite et les signalements privés la citent |

Double authentification partout. Chaque compte appartient à DaDa SARL,
jamais à une personne seule, et n'est relié à aucun compte de Dada.

**Accords à obtenir avant la première version** (aucune n'est installée ici) :

| Dépendance | Rôle | Version | Licence | Taille |
|---|---|---|---|---|
| `typescript` | Dépendance de développement de `js/` : compiler `src/index.ts` en ESM avec ses types (`npm run build`) | 5.9.3 (celle de `kaayezi-web`) | Apache-2.0 | 23 Mo installée (mesurée dans `kaayezi-web/node_modules`) |
| `setuptools` | Outil de construction de `python/` (table `[build-system]`, absente exprès) | 77 ou plus | MIT | à mesurer au téléchargement |
| Les actions GitHub de la section 7 | Construire et publier depuis la CI | épinglées par SHA de commit | celles de chaque action | sans objet |

Le texte officiel de la licence CC BY 4.0 (`legalcode.txt`, sur
creativecommons.org) se pose aussi dans `donnees/LICENSE`, qui n'en donne
aujourd'hui que l'adresse : un téléchargement, donc avec son accord.

## 2. Quand publier la première fois

**Recommandation : attendre la première publication du référentiel
camerounais.** Aujourd'hui `donnees/` est vide (aucune version CM publiée,
les preuves terrain manquent) ; un paquet sans données ne sert qu'à qui
charge ses propres exports. La version 0.1.0 partira donc avec `CM` embarqué.

## 3. Les versions

- **Une seule version pour les trois paquets**, en semver, posée par
  `python3 outils/version.py 0.1.1` (npm et PyPI) et par l'étiquette git
  `v0.1.1` (Packagist).
- **Une nouvelle publication du référentiel** : version corrective
  (`0.1.0` vers `0.1.1`). La réponse garde sa forme ; seules les données
  changent, et `referential_version` le dit.
- **Une correction ou un ajout dans le code** : corrective ou mineure selon
  semver.
- **Un nouveau format d'export** (format 2) : majeure.
- On ne retire jamais une version publiée (`npm unpublish`, suppression sur
  PyPI) : on en publie une nouvelle.

## 4. Packagist : le dépôt divisé

Packagist lit `composer.json` à la racine d'un dépôt, et les versions dans
ses étiquettes. Le paquet PHP vit dans `php/` : il lui faut donc un dépôt à
lui, **en lecture seule**, refait à chaque version depuis ce dépôt.

```bash
git subtree split --prefix=php -b paquet-php
git push git@github.com:kaayezi/phone-php.git paquet-php:main
git push git@github.com:kaayezi/phone-php.git paquet-php:refs/tags/v0.1.1
```

`php/` contient tout ce que le paquet doit porter : `src/`, `donnees/` (les
exports et leur licence), `LICENSE`, `README.md`, `composer.json`. Ensuite,
une seule fois : déclarer `https://github.com/kaayezi/phone-php` sur
Packagist, qui suit ensuite les étiquettes par l'intégration GitHub. Le
dépôt divisé n'accepte aucune demande de fusion : sa description renvoie
ici.

## 5. npm et PyPI

**npm, avec provenance.** Depuis GitHub Actions (permission
`id-token: write`), dans `js/` :

```bash
npm ci            # installe typescript, une fois accordé
npm run build     # dist/index.js et dist/index.d.ts
npm test
npm publish --provenance --access public
```

`--provenance` relie le paquet publié au commit et au flux qui l'ont
construit. npm propose aussi la publication de confiance (OIDC, sans
jeton) : la préférer si elle est disponible pour le paquet. Si npm exige que
le paquet existe avant d'y attacher un éditeur de confiance, la toute
première version part avec un jeton granulaire à durée courte, révoqué
aussitôt : à vérifier le jour même dans la documentation de npm.

**PyPI, par publication de confiance.** Sur PyPI, déclarer un éditeur de
confiance **en attente** pour le projet `kaayezi-phone` : propriétaire
`kaayezi`, dépôt `kaayezi-libs`, flux `publier.yml`, environnement `pypi`.
Aucun jeton n'est créé ni stocké. Le flux construit dans `python/`
(`python -m build`, une fois l'outil accordé) puis publie avec l'action
officielle de PyPA.

## 6. Chaque publication du référentiel déclenche une version

1. La console publie `CM 2026.12.1` ; la page de la publication donne
   l'empreinte SHA-256 du fichier (le pointeur).
2. Un mainteneur pose la version, empreinte vérifiée deux fois (calculée,
   puis comparée à l'ETag de l'API et à celle de la console) :

   ```bash
   python3 outils/recuperer_version.py --api https://<hôte>/v1 --libelle "CM 2026.12.1" --sha256 <empreinte>
   python3 outils/embarquer.py
   sh outils/tout_tester.sh
   python3 outils/version.py 0.1.1
   git commit -s -am "Données : CM 2026.12.1"
   git tag v0.1.1
   ```

   Sur le poste où tourne l'API, `--depot <dossier des versions>` remplace
   `--api`. Le script refuse tout export qui n'est pas une publication
   (graine, pays fictif), qui n'a pas le libellé demandé ou dont l'empreinte
   diffère.
3. L'étiquette lance le flux de publication (section 7) : npm, PyPI, puis
   le dépôt divisé pour Packagist.
4. **Un retour arrière** dans l'API est une nouvelle publication d'un export
   existant : il redevient une nouvelle version corrective des paquets,
   jamais un retrait.

**Plus tard, sans main** : à la publication, l'API pourra appeler
`repository_dispatch` sur ce dépôt avec le libellé et l'empreinte, et un
flux fera les étapes 2 et 3 jusqu'à une demande de fusion que relit un
mainteneur. Il faudra pour cela un jeton GitHub côté API : une ressource de
plus à décider, pas avant que le rythme des publications le justifie.

## 7. Le flux de publication (esquisse, non active)

À poser dans `.github/workflows/publier.yml` le jour de la première
version, chaque action épinglée par le SHA de son commit au moment de
l'écrire. Il n'est pas dans le dépôt aujourd'hui, pour que rien ne parte
par erreur.

```yaml
name: publier
on:
  push:
    tags: ["v*"]
permissions:
  contents: read
jobs:
  tester:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<sha>
      - uses: actions/setup-node@<sha>
        with: { node-version: "22" }
      - uses: shivammathur/setup-php@<sha>
        with: { php-version: "8.1" }
      - uses: actions/setup-python@<sha>
        with: { python-version: "3.9" }
      - run: sh outils/tout_tester.sh
  npm:
    needs: tester
    runs-on: ubuntu-latest
    permissions: { contents: read, id-token: write }
    steps:
      - uses: actions/checkout@<sha>
      - uses: actions/setup-node@<sha>
        with: { node-version: "22", registry-url: "https://registry.npmjs.org" }
      - run: npm ci && npm run build && npm publish --provenance --access public
        working-directory: js
  pypi:
    needs: tester
    runs-on: ubuntu-latest
    environment: pypi
    permissions: { contents: read, id-token: write }
    steps:
      - uses: actions/checkout@<sha>
      - uses: actions/setup-python@<sha>
        with: { python-version: "3.12" }
      - run: python -m pip install build && python -m build
        working-directory: python
      - uses: pypa/gh-action-pypi-publish@<sha>
        with: { packages-dir: python/dist }
  packagist:
    needs: tester
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<sha>
        with: { fetch-depth: 0 }
      - run: |
          git subtree split --prefix=php -b paquet-php
          git push "https://x-access-token:${{ secrets.PHONE_PHP_TOKEN }}@github.com/kaayezi/phone-php.git" paquet-php:main
          git push "https://x-access-token:${{ secrets.PHONE_PHP_TOKEN }}@github.com/kaayezi/phone-php.git" "paquet-php:refs/tags/${GITHUB_REF_NAME}"
```

La CI des demandes de fusion (un autre flux) rejoue `outils/tout_tester.sh`
sur PHP 8.1 et la dernière, Node 22 et la dernière, Python 3.9 et la
dernière ; elle refuse un commit sans `Signed-off-by` (vérification DCO) et
toute demande de fusion qui touche `donnees/`, `*/donnees/` ou
`conformite/`.

## 8. Avant d'ouvrir le dépôt au public

- [ ] Les comptes de la section 1 existent ; les accords sont donnés.
- [ ] L'adresse de contact est écrite dans `CODE_OF_CONDUCT.md`.
- [ ] Le texte officiel de CC BY 4.0 est dans `donnees/LICENSE`.
- [ ] Le signalement privé de vulnérabilité est activé sur le dépôt GitHub.
- [ ] La CI des demandes de fusion tourne (section 7).
- [ ] `conformite/` a zéro écart avec sa source
      (`python3 outils/verifier_conformite.py`).
- [ ] Aucun export d'un vrai pays n'est dans l'histoire git avant sa
      publication (`git log --all --stat -- donnees/`).
