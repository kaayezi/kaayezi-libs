# Publier les paquets

> Pour les mainteneurs. Le guide pas à pas, champ par champ, relevé le
> 2026-12-02 dans la documentation de npm, de PyPI, de Packagist, de
> GitHub et de l'annuaire officiel des serveurs MCP. Une interface change : un libellé qui ne correspond plus se
> signale ici, par une demande de fusion.

**Le principe.** Un seul dépôt GitHub, cinq registres, **une étiquette
`vX.Y.Z` = une version de chaque paquet** (plus `go/vX.Y.Z` sur le même
commit, pour le module Go) : les cinq bibliothèques et le
serveur MCP `kaayezi-mcp`, qui dépend de `kaayezi-phone` à la même
version exacte. Aucun jeton n'est stocké nulle
part :

| Registre | Paquet | Comment il publie |
|---|---|---|
| PyPI | `kaayezi-phone` | Publication de confiance (OIDC) depuis `publication.yml`, après l'approbation d'un mainteneur dans l'environnement GitHub `pypi` |
| npm | `kaayezi-phone` | La **première** version à la main (npm l'exige : un paquet doit exister avant qu'on lui déclare un éditeur de confiance). Ensuite : `npm stage publish` depuis la CI (OIDC), approbation dans l'environnement `npm`, puis approbation finale sur npmjs.com avec la double authentification |
| npm | `kaayezi-mcp` | Comme `kaayezi-phone`, juste après lui : la première version à la main (B8), ensuite par étapes depuis la CI. Il n'a rien à construire (JavaScript tel quel) |
| Annuaire MCP | `io.github.kaayezi/mcp` | Facultatif, après npm : une fiche (`mcp/server.json`) envoyée par `mcp-publisher` (B10). L'annuaire n'héberge que la fiche, jamais le paquet |
| Packagist | `kaayezi/phone` | Lit l'étiquette git par son crochet GitHub : rien à lancer. `composer.json` est à la racine du dépôt ; `.gitattributes` ne laisse partir que le paquet PHP (`outils/verifier_paquet_php.py` le contrôle) |
| crates.io | `kaayezi-phone` | La **première** version à la main (crates.io l'exige : une caisse doit exister avant qu'on lui déclare une publication de confiance). Ensuite : publication de confiance (OIDC) depuis `publication.yml`, après l'approbation dans l'environnement `crates` (partie G) |
| Proxy Go | `github.com/kaayezi/kaayezi-libs/go` | Aucun compte : le proxy Go lit l'étiquette `go/vX.Y.Z` (le module vit dans `go/`, son étiquette en porte le préfixe), et pkg.go.dev le montre ensuite (partie G) |

Les noms ci-dessous (`kaayezi`, `kaayezi-libs`, `publication.yml`, `npm`,
`pypi`, `kaayezi-mcp`, `io.github.kaayezi/mcp`) sont écrits dans le dépôt
(`js/package.json`, `mcp/package.json` et son `mcpName`, `mcp/server.json`,
`composer.json`, `python/pyproject.toml`, les flux). **Si l'un est pris** sur un service,
s'arrêter : tout le dépôt doit changer avec lui.

---

## Partie A · Préparer, sans rien publier (maintenant)

Le dépôt reste **privé** jusqu'au jour de la première version : le nom
Kaayezi n'est pas encore protégé (recherche d'antériorité OAPI, domaines).
Rien de cette partie ne rend quoi que ce soit public.

### A1. GitHub : l'organisation

1. github.com, en haut à droite : **+** puis **New organization**, puis le
   plan **Free**.
2. Champs :

   | Champ | Valeur |
   |---|---|
   | Organization name | `kaayezi` |
   | Contact email | l'adresse de contact de Kaayezi (celle de Doumba Jean Calvain en attendant le domaine) |
   | This organization belongs to | **A business or institution** |
   | Name of business or institution | `DaDa SARL` |

3. Dans l'organisation : **Settings**, **Authentication security**, cocher
   **Require two-factor authentication for everyone in the kaayezi
   organization**.
4. **Settings**, **Member privileges** : **Base permissions** à **No
   permission** (chacun reçoit ses droits dépôt par dépôt).

### A2. GitHub : le dépôt

1. Dans l'organisation : **New repository**.

   | Champ | Valeur |
   |---|---|
   | Owner | `kaayezi` |
   | Repository name | `kaayezi-libs` |
   | Description | `Valider et classer des numéros de téléphone hors ligne (npm, Composer, PyPI) · Offline phone number validation and classification` |
   | Visibility | **Private** (public le jour de la première version, B2) |
   | Add a README, .gitignore, license | **rien** : le dépôt doit être vide |

2. Pousser le dépôt local (depuis `kaayezi-workspace/kaayezi-libs`) :

   ```bash
   git remote add origin git@github.com:kaayezi/kaayezi-libs.git
   git push -u origin main
   ```

3. **About** (roue dentée à droite de la page du dépôt) : **Topics**
   `phone-number`, `e164`, `validation`, `mobile-money`, `offline` ;
   **Website** vide tant que le domaine n'est pas acheté.

### A3. GitHub : les réglages du dépôt

**Settings, General**

- **Features** : décocher **Wikis** ; garder **Issues**.
- **Pull Requests** : seul **Allow squash merging** coché ; cocher
  **Always suggest updating pull request branches** et **Automatically
  delete head branches**.

**Settings, Actions, General**

- **Actions permissions** : **Allow kaayezi, and select non-kaayezi,
  actions and reusable workflows**, cocher **Allow actions created by
  GitHub**, et dans la liste : `shivammathur/setup-php@*,
  pypa/gh-action-pypi-publish@*, rust-lang/crates-io-auth-action@*`. Une
  action extérieure ajoutée à un flux s'ajoute ici aussi : sinon GitHub
  refuse de la lancer, et la CI des demandes de fusion ne voit rien pour
  `publication.yml`, qui ne tourne que sur une étiquette.
- Cocher **Require actions to be pinned to a full-length commit SHA**
  (toutes les actions du dépôt le sont déjà).
- **Fork pull request workflows from outside collaborators** : **Require
  approval for all external contributors**.
- **Workflow permissions** : **Read repository contents and packages
  permissions** ; décocher **Allow GitHub Actions to create and approve pull
  requests**.

La protection des branches, des étiquettes et la sécurité avancée
attendent que le dépôt soit public (B3) : sur le plan gratuit, GitHub ne
les applique qu'aux dépôts publics.

### A4. npm : rien à créer

Le compte et sa double authentification existent déjà (2026-12-02).

Les deux paquets npm sont **sans portée** : `kaayezi-phone` et
`kaayezi-mcp`. npm refuse l'organisation `kaayezi` (donc la portée
`@kaayezi`) et son support ne répond pas ; Doumba Jean Calvain a choisi
le 2026-12-11 de publier sans portée, sous le même nom que sur PyPI. Ce
nom est définitif : le changer plus tard casserait chaque installation.
Aucune organisation à créer : les deux paquets naîtront sous le compte de
Doumba Jean Calvain à la première version (B8). Si npm refuse aussi ces
noms à B8, s'arrêter là pour npm : PyPI et Packagist sont déjà sortis.

### A5. PyPI : le compte et l'éditeur de confiance

1. <https://pypi.org/account/register/> : **Name** (Doumba Jean Calvain),
   **Email address**, **Username**, **Password**. Confirmer l'adresse par le
   courriel reçu.
2. La double authentification est obligatoire pour publier : **Account
   settings**, **Two factor authentication (2FA)**, **Add 2FA with
   authentication application** (ou une clé de sécurité). Générer les
   **codes de récupération** et les ranger hors de la machine.
3. **Your account**, **Publishing**, section **Add a new pending
   publisher**, onglet **GitHub** :

   | Champ | Valeur |
   |---|---|
   | Project Name | `kaayezi-phone` |
   | Owner | `kaayezi` |
   | Repository name | `kaayezi-libs` |
   | Workflow name | `publication.yml` |
   | Environment name | `pypi` |

   Puis **Add**. Un éditeur en attente **ne réserve pas le nom** : il crée
   le projet à la première publication. Il fonctionne alors que le dépôt est
   encore privé.

### A6. Packagist : relier GitHub

Le compte et sa double authentification existent déjà (2026-12-02).

1. Sur packagist.org, dans le profil : relier le compte GitHub (connexion
   par GitHub). C'est ce lien qui posera le crochet de mise à jour.
2. Sur GitHub : **Settings** (du compte personnel), **Applications**, **Authorized
   OAuth Apps**, **Packagist**, puis dans **Organization access** :
   **Grant** sur `kaayezi`.

Ne pas déclarer le paquet maintenant : Packagist exige un dépôt public (B5).

### A7. Le premier passage de la CI

Le `git push` d'A2 lance **CI** (onglet **Actions**). Tout doit être vert :
contrôles, PHP 8.1 à 8.5, le paquet npm installé sur Node 18 à 24, la roue
Python installée sur Python 3.9 à 3.14. **Cette CI n'a encore jamais
tourné** : un rouge au premier passage se corrige avant tout le reste.


---

## Partie B · La première version, 0.1.0 (la préversion)

**Faite le 2026-12-16** : étiquette `v0.1.0` sur `534099f`, Packagist,
PyPI (publication de confiance) et npm (à la main), vérifiés tous les
quatre (B9). Les étapes ci-dessous restent comme mémoire.

**On ne publie pas un paquet sans données.** Décision de Doumba Jean
Calvain, le 2026-12-11 : pour que les bibliothèques servent avant la
première publication de CM, la 0.1.0 part en **préversion** avec la
graine compilée `CM 2026.11.0` (`origin: "seed"`, datée du 2026-11-24),
telle que la compilent les jeux de conformité de l'API, avec ses niveaux
de confiance honnêtes : aucun préfixe `assigned`. Les versions publiées en
local par la console (`CM 2026.12.1`, `CM 2026.12.2`) ne s'embarquent pas :
leurs preuves de terrain sont des essais. Le README, chaque `llms.txt` et
chaque fiche de registre disent la préversion, en français et en anglais ;
le serveur MCP rend l'avis `PREVIEW_DATA`. Cette exception ne vaut que pour
les versions 0.x (`outils/embarquer.py` refuse une graine au-delà).

### B1. Embarquer les données

**Pour la 0.1.0, c'est fait** (la graine, depuis le poste des
mainteneurs, à côté de `kaayezi-api`) :

```bash
python3 outils/recuperer_version.py --graine ../kaayezi-api/conformite/exports/CM.json --libelle "CM 2026.11.0"
python3 outils/embarquer.py
sh outils/tout_tester.sh
```

**Le jour où CM est publié** (une version suivante, D), la publication
remplace la graine, sur une branche :

```bash
git switch -c donnees/cm-2026-12-1
python3 outils/recuperer_version.py --api https://<hôte de l'API>/v1 --libelle "CM 2026.12.1" --sha256 <empreinte>
python3 outils/embarquer.py
sh outils/tout_tester.sh
```

L'empreinte vient de la page de la publication dans la console ; le script
la recompare au fichier et à l'ETag de l'API. Sur le poste de l'API,
`--depot <dossier des versions>` remplace `--api`. Dans `CHANGELOG.md`,
ajouter la ligne des données, puis demande de fusion, CI verte, fusion
(squash).

Avant l'étiquette de la 0.1.0 : dans `CHANGELOG.md`, remplacer
`## [0.1.0] · non publiée · unreleased` par `## [0.1.0] · 2026-MM-JJ` (le
jour de l'étiquette), et commiter sur `main`.

### B2. Rendre le dépôt public

Avant, cocher la liste de la section E. Puis **Settings**, **General**,
**Danger Zone**, **Change repository visibility**, **Change visibility**,
**Make public**.

### B3. Protéger le dépôt

**Settings, Advanced Security** (ou **Code security**) : activer **Private
vulnerability reporting** (`SECURITY.md` y renvoie), **Dependabot alerts**,
**Dependabot security updates**, **Secret scanning** et **Push protection**.

**Settings, Rules, Rulesets, New ruleset, New branch ruleset**

| Champ | Valeur |
|---|---|
| Ruleset Name | `main` |
| Enforcement status | **Active** |
| Bypass list | vide |
| Target branches | **Add target**, **Include default branch** |
| Restrict deletions | coché |
| Require a pull request before merging | coché, **Required approvals** : `0` tant qu'il n'y a qu'un mainteneur, `1` dès le second |
| Require status checks to pass | coché, **Add checks** : chaque contrôle de la CI (« Contrôles du dépôt », « PHP 8.1 » à « PHP 8.5 », etc.), tels que les liste le dernier passage |
| Block force pushes | coché |

**Settings, Rules, Rulesets, New ruleset, New tag ruleset**

| Champ | Valeur |
|---|---|
| Ruleset Name | `versions` |
| Enforcement status | **Active** |
| Bypass list | **Add bypass**, **Repository admin** |
| Target tags | **Add target**, **Include by pattern**, `v*` |
| Restrict creations | coché (seuls les administrateurs posent une version) |
| Restrict updates | coché (une version ne se déplace jamais) |
| Restrict deletions | coché |
| Block force pushes | coché |

### B4. Les environnements de publication

Ils n'existent sur le plan gratuit que pour un dépôt public : maintenant
seulement. **Settings**, **Environments**, **New environment**, deux fois :

| Champ | `pypi` | `npm` |
|---|---|---|
| Name | `pypi` | `npm` |
| Required reviewers | coché, l'identifiant GitHub du mainteneur | pareil |
| Prevent self-review | **décoché** tant qu'il n'y a qu'un mainteneur (coché, il ne pourrait jamais approuver sa propre version) | **décoché** |
| Wait timer | décoché | décoché |
| Allow administrators to bypass configured protection rules | **décoché** | **décoché** |
| Deployment branches and tags | **Selected branches and tags**, **Add deployment branch or tag rule**, **Ref type** : Tag, motif `v*`, **Add rule** | pareil |

Puis **Save protection rules**. Aucun secret, aucune variable dans ces
environnements.

### B5. Packagist : déclarer le paquet

1. <https://packagist.org/packages/submit>.
2. **Repository URL** : `https://github.com/kaayezi/kaayezi-libs`, puis
   **Check**, puis **Submit**. Packagist lit `composer.json` et crée
   `kaayezi/phone` (le nom ne se change plus ensuite).
3. Sur la page du paquet, aucun avertissement « not auto-updated » ne doit
   paraître. S'il paraît, poser le crochet à la main : sur GitHub,
   **Settings**, **Webhooks**, **Add webhook** :

   | Champ | Valeur |
   |---|---|
   | Payload URL | `https://packagist.org/api/github?username=<identifiant Packagist>` |
   | Content type | `application/json` |
   | Secret | l'**API Token** du compte, sur <https://packagist.org/profile/> |
   | Which events | **Just the push event** |
   | Active | coché |

### B6. Poser l'étiquette

Sur un `main` à jour et vert :

```bash
git switch main && git pull
python3 outils/version.py --etiquette v0.1.0
git tag -a v0.1.0 -m "v0.1.0"
git push origin v0.1.0
```

**L'étiquette est publique dès qu'elle est poussée** : Packagist la lit
aussitôt, CI ou pas. D'où la règle : on n'étiquette qu'un commit de `main`
déjà vert.

### B7. Approuver PyPI

L'onglet **Actions** montre **Publication** : contrôle de l'étiquette, CI
complète, puis le travail **PyPI** attend. **Review deployments**, cocher
`pypi`, **Approve and deploy**. Le travail **npm** est sauté (normal pour
la première version) ; la **note de version GitHub** se crée avec les
paquets construits en pièces jointes.

Vérifier <https://pypi.org/project/kaayezi-phone/> : la version, et la
mention de la publication de confiance et de ses attestations.

### B8. npm : la première publication, à la main

Publier **exactement** les paquets que la CI a construits et testés : les
télécharger depuis la note de version GitHub `v0.1.0`
(`kaayezi-phone-0.1.0.tgz` et `kaayezi-mcp-0.1.0.tgz`), puis, **dans cet
ordre** (le serveur MCP dépend de la bibliothèque) :

```bash
npm login
npm publish ./kaayezi-phone-0.1.0.tgz --access public
npm publish ./kaayezi-mcp-0.1.0.tgz --access public
```

npm demande le code de double authentification à chaque publication. Cette version-là n'aura
pas de provenance (publiée depuis un poste, pas depuis la CI) ; les suivantes l'auront.

Ce que npm 11 a fait le 2026-12-16, à savoir pour la prochaine fois :

- chaque `npm publish` ouvre une page de confirmation sur npmjs.com (Entrée
  dans le terminal), puis dit « being processed » : la version passe d'abord
  par une **étape**, et le registre ne montre qu'un paquet vide,
  `0.0.0-stage`, marqué `latest`, pendant quelques minutes ;
- relancer `npm publish` pendant ce temps rend **409** (« Cannot publish
  over previously staged version ») : ce n'est pas un échec, l'envoi est
  déjà parti ; ne rien relancer, attendre le courriel « A new version of
  the package … was published » ;
- un poste qui a lu le registre pendant l'attente garde `0.0.0-stage` en
  cache : vérifier avec `npm view <paquet> dist-tags --prefer-online` et
  installer avec `--prefer-online`.

### B9. Vérifier les quatre

Dans un dossier jetable, hors de l'arbre de VS Code :

```bash
npm install kaayezi-phone && node -e 'import("kaayezi-phone").then(m => console.log(m.embeddedVersions()))'
composer require kaayezi/phone
python3 -m venv v && v/bin/pip install kaayezi-phone && v/bin/python -c 'import kaayezi_phone as k; print(k.embedded_versions())'
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"essai","version":"0"}}}' '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_countries"}}' | npx -y kaayezi-mcp
```

Chacun doit dire la même version du référentiel (pour le serveur MCP :
`countries` dans la seconde réponse). Puis l'ajouter à un client
(`mcp/README.md`) et lui poser une question sur un numéro de la plage
publiée : la réponse doit citer `referential_version`.

### B10. L'annuaire officiel des serveurs MCP (facultatif)

L'annuaire de modelcontextprotocol.io (<https://registry.modelcontextprotocol.io>,
code sur <https://github.com/modelcontextprotocol/registry>) liste les
serveurs que les clients et les catalogues découvrent. Relevé le
2026-12-02 : il se dit encore **en préversion** (« breaking changes or data
resets may occur ») ; son dernier état daté est le gel de l'API en v0.1,
le 2025-10-24. Il n'héberge que la fiche `mcp/server.json` : le paquet npm
doit être publié avant (B8).

Ce que le dépôt porte déjà : le nom `io.github.kaayezi/mcp` dans
`mcp/server.json` et dans le champ `mcpName` de `mcp/package.json`
(l'annuaire vérifie que les deux sont égaux, sur le registre public de
npm), et la version, que `outils/version.py` tient.

1. Installer `mcp-publisher` (un téléchargement : depuis les versions
   publiées du dépôt `modelcontextprotocol/registry`, ou `brew install
   mcp-publisher`), hors de l'arbre de VS Code. `mcp-publisher --help`
   doit lister `init`, `login`, `publish`, `validate`.
2. Le nom `io.github.kaayezi/...` exige d'être **propriétaire (Owner)** de
   l'organisation GitHub `kaayezi`. La connexion ordinaire
   (`mcp-publisher login github`, par code d'appareil) **ne peut pas**
   publier sous une organisation aujourd'hui (issue #1468 du dépôt de
   l'annuaire). Deux voies :
   - un jeton d'accès personnel à **grain fin**, propriétaire `kaayezi`,
     **Organization permissions**, **Members**, **Read-only**, sans aucun
     droit sur les dépôts, de courte durée :
     `mcp-publisher login github --token <jeton>` ;
   - plus tard, la publication depuis GitHub Actions (OIDC), sans jeton,
     à ajouter à `publication.yml`.
3. Depuis `kaayezi-libs/mcp` :

   ```bash
   mcp-publisher validate
   mcp-publisher publish
   curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.kaayezi/mcp"
   ```

4. Révoquer le jeton aussitôt (GitHub, **Settings**, **Developer
   settings**, **Personal access tokens**).

Le schéma de la fiche (`$schema`, daté 2025-12-11) est celui de la
documentation lue ; `mcp-publisher validate` dit s'il a changé.

---

## Partie C · Automatiser npm (le jour de la version suivante)

npm **périme** un éditeur de confiance qui n'a pas publié **dans les deux
jours** de sa création : le déclarer le jour même où l'on étiquette la
version suivante, pas avant.

1. npmjs.com, paquet `kaayezi-phone`, onglet **Settings**, section
   **Trusted Publisher**, **Select your publisher** : **GitHub Actions**.
   **Puis la même chose, champ pour champ, sur `kaayezi-mcp`, le même
   jour** : le travail `npm` met les deux en attente l'un après l'autre et
   échoue si l'un n'a pas son éditeur de confiance.

   | Champ | Valeur |
   |---|---|
   | Organization or user | `kaayezi` |
   | Repository | `kaayezi-libs` |
   | Workflow filename | `publication.yml` |
   | Environment name | `npm` |
   | Allowed actions | **`npm stage publish` seulement** (pas `npm publish`) |

   Tout est sensible à la casse et npm ne vérifie rien à l'enregistrement :
   une faute ne se voit qu'à la publication.
2. Même page, **Publishing access** : **Require two-factor authentication
   and disallow tokens**, puis **Update Package Settings** (sur les deux
   paquets).
3. GitHub, **Settings**, **Secrets and variables**, **Actions**, onglet
   **Variables**, **New repository variable** : **Name** `NPM_PUBLICATION`,
   **Value** `automatique`, **Add variable**.
4. Poser l'étiquette (section D). Après l'approbation des environnements
   `pypi` et `npm`, la version attend sur npmjs.com : onglet **Staged
   Packages** de chaque paquet, **Approve**, code de double
   authentification ; `kaayezi-phone` d'abord, `kaayezi-mcp` ensuite. (En
   ligne de commande : `npm stage list`, puis `npm stage approve <id>`.)

---

## Partie D · Chaque version ensuite

1. Les changements arrivent par demandes de fusion ; pour des données :
   B1, avec le nouveau libellé.
2. Sur une branche : `python3 outils/version.py X.Y.Z` (les deux paquets
   npm et le verrou, PyPI, `rust/Cargo.toml`, `mcp/server.json`), la section `## [X.Y.Z] · date` du `CHANGELOG.md`, demande de
   fusion, CI verte, fusion.
3. B6 avec `vX.Y.Z` **et `go/vX.Y.Z`** sur le même commit (G3), puis
   approuver `pypi`, `npm` et `crates` dans **Actions**, puis
   **Approve** dans **Staged Packages** sur npmjs.com (la bibliothèque,
   puis le serveur MCP). Packagist suit seul. Si le serveur est dans
   l'annuaire MCP : B10, étape 3, pour la nouvelle version.

**Quelle version.** Une nouvelle publication du référentiel : corrective
(`0.1.0` vers `0.1.1`), la réponse garde sa forme. Une correction ou un ajout
de code : corrective ou mineure selon SemVer. Un nouveau format d'export
(format 2) : majeure. Un retour arrière du référentiel est une nouvelle
publication, donc une nouvelle version corrective.

---

## Partie E · Avant de rendre le dépôt public

- [x] L'adresse de contact est écrite dans `CODE_OF_CONDUCT.md` :
      l'adresse personnelle de Doumba Jean Calvain, en attendant une boîte
      propre à Kaayezi (choix du 2026-12-16).
- [x] La licence des données : `donnees/LICENSE` donne l'adresse du texte
      officiel de CC BY 4.0, ce que la licence elle-même accepte (section
      3(a)(1)(C) : « the text of, or the URI or hyperlink to »). Recopier le
      texte entier reste possible plus tard, avec un téléchargement accordé.
- [x] `<hôte de l'API>` ne reste que dans la marche à suivre de la version
      qui embarquera une publication (B1, D) : la préversion n'en a pas
      besoin (vérifié le 2026-12-16).
- [x] `python3 outils/verifier_conformite.py` dit « Zéro écart » sur le
      poste des mainteneurs (2026-12-16).
- [x] Aucun export d'un vrai pays dans l'histoire git, hors la graine
      `CM 2026.11.0` de la préversion (décision du 2026-12-11) :
      `git log --all --stat -- donnees/` (vérifié le 2026-12-16).
- [x] Le nom Kaayezi n'est pas encore protégé (recherche d'antériorité
      OAPI, domaines non achetés) : Doumba Jean Calvain le sait et a choisi
      le 2026-12-16 de publier sans attendre, en acceptant qu'un dépôt
      public et des paquets publiés montrent le nom à tous.

---

## Partie F · Si quelque chose tourne mal

- **Une version fautive est sortie** : ne rien supprimer, publier la
  suivante. Puis la marquer : npm,
  `npm deprecate kaayezi-phone@X.Y.Z "Utiliser X.Y.Z+1"` (et de même
  `kaayezi-mcp`) ; l'annuaire MCP, `mcp-publisher status` ; PyPI, page du
  projet, **Manage**, **Releases**, **Options**, **Yank** ; Packagist n'a
  pas de retrait : la version suivante suffit.
- **La CI casse après l'étiquette** : rien ne part vers npm ni PyPI, mais
  Packagist a déjà l'étiquette. Corriger, puis publier `X.Y.Z+1`. Ne jamais
  déplacer une étiquette (le ruleset `versions` l'interdit).
- **npm répond `ENEEDAUTH`** : comparer lettre à lettre l'éditeur de
  confiance (section C) au fichier `publication.yml` et à
  `repository.url` de `js/package.json` ; un éditeur créé il y a plus de
  deux jours sans publication est périmé : le supprimer et le recréer.
- **PyPI refuse l'éditeur** : l'environnement GitHub doit s'appeler
  exactement `pypi`, et le flux `publication.yml`.

---

## Partie G · Rust et Go, la première version

> Écrite le 2026-12-16, avec l'arrivée de `rust/` et `go/`, d'après la
> documentation de crates.io (publication de confiance) et du proxy Go. Toute
> la partie est jouée le 2026-12-22. La publication automatique de la caisse,
> elle, n'a pas encore servi : la version suivante en sera le premier essai.
> Un libellé qui ne correspond plus se corrige ici.

Décidé par Doumba Jean Calvain le 2026-12-22 : les deux bibliothèques sortent
**en 0.1.0**, le numéro et la graine des autres paquets, sans attendre la
version suivante ni republier ceux qui ne changent pas. Exception de cette
première fois : la caisse et `go/v0.1.0` partent de `4623646`, un commit
plus récent que `v0.1.0`. Dès la version suivante, les deux étiquettes sont sur le même.

### G1. GitHub : l'étiquette du module Go et l'environnement `crates`

1. **Settings, Rules, Rulesets**, le jeu `versions` (B3), **Target tags** :
   **Add target**, **Include by pattern**, `go/v*`, puis **Save changes**.
   Sans cela, l'étiquette du module Go n'a aucune protection.
2. **Settings, Environments, New environment** : `crates`, réglé comme
   `pypi` et `npm` (B4), avec le motif d'étiquette `v*`.
3. **Settings, Actions, General** : `rust-lang/crates-io-auth-action@*` dans
   la liste des actions permises (A3).

### G2. crates.io : le compte et la première publication, à la main

1. <https://crates.io>, **Log in with GitHub**, avec le compte du
   mainteneur. **Account Settings** : une adresse e-mail **vérifiée**
   (crates.io refuse de publier sans elle).
2. **Account Settings, API Tokens, New Token** :

   | Champ | Valeur |
   |---|---|
   | Name | `kaayezi-phone premiere version` |
   | Expiration | **7 days** |
   | Scopes | **publish-new** seulement |
   | Crates | `kaayezi-phone` |

3. Sur le commit étiqueté (après G3), dans `rust/` :

   ```bash
   cargo login            # colle le jeton, gardé dans ~/.cargo/credentials.toml
   cargo publish --dry-run
   cargo publish
   cargo logout           # efface le jeton du poste
   ```

   Puis sur crates.io, **API Tokens** : **Revoke** sur ce jeton.
4. Page de la caisse, **Settings, Trusted Publishing, Add** :

   | Champ | Valeur |
   |---|---|
   | Publisher | **GitHub** |
   | Repository owner | `kaayezi` |
   | Repository name | `kaayezi-libs` |
   | Workflow filename | `publication.yml` |
   | Environment | `crates` |

5. GitHub, **Settings, Secrets and variables, Actions, Variables** :
   `CRATES_PUBLICATION` = `automatique`. Les versions suivantes partent
   seules, après l'approbation de l'environnement `crates`.

**Une version publiée sur crates.io ne s'efface pas** : `cargo yank` la
retire des nouvelles résolutions, rien de plus.

### G3. Go : l'étiquette du module

Le module vit dans `go/` : le proxy Go ne le lit que sous une étiquette
préfixée, `go/vX.Y.Z`, posée **sur le même commit** que `vX.Y.Z`.

```bash
git tag -a go/vX.Y.Z -m "go/vX.Y.Z" vX.Y.Z^{}
git push origin go/vX.Y.Z
```

Puis faire connaître la version au proxy, et donc à pkg.go.dev :

```bash
GOPROXY=https://proxy.golang.org GOFLAGS=-mod=mod go list -m github.com/kaayezi/kaayezi-libs/go@vX.Y.Z
```

**Une version vue par le proxy Go y reste pour toujours**, même si
l'étiquette est retirée : on n'étiquette qu'un commit de `main` déjà vert,
comme pour Packagist. Une version fautive se signale par une directive
`retract` dans `go/go.mod` à la version suivante.

### G4. Vérifier

```bash
cargo search kaayezi-phone                     # la version attendue
cd "$(mktemp -d)" && go mod init essai && go get github.com/kaayezi/kaayezi-libs/go@vX.Y.Z
```

Le premier `go get` peut attendre plus d'une minute, le temps que le proxy lise
le dépôt : le relancer (vécu le 2026-12-22). Et
<https://pkg.go.dev/github.com/kaayezi/kaayezi-libs/go/phone>, qui doit
reconnaître la licence (MIT pour le code, CC BY 4.0 pour les données).

---

## Annexe · Les outils de construction

Accordés par Doumba Jean Calvain le 2026-12-02. Aucun ne voyage avec les
paquets, aucun ne s'installe sur le poste : la CI seule les télécharge.

| Outil | Rôle | Version | Licence | Taille |
|---|---|---|---|---|
| `typescript` | Compiler `js/src` en ESM avec ses types (`npm pack` lance `prepack`) | 5.9.3, épinglée dans `js/package-lock.json` | Apache-2.0 | 23,6 Mo, aucune dépendance |
| `flit_core` | Construire la roue et l'archive source de `python/` | 4.2.0, épinglée par empreinte dans `python/requirements-build.txt` | BSD-3-Clause | 48 Ko, aucune dépendance |
| Actions GitHub | `checkout`, `setup-node`, `setup-python`, `upload-artifact`, `download-artifact`, `shivammathur/setup-php` 2.40.0, `pypa/gh-action-pypi-publish` 1.14.3 | épinglées par SHA de commit, tenues à jour par Dependabot | celles de chaque action | sans objet |
