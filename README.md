# kaayezi-libs

[Français](#français) · [English](#english)

## Français

Les bibliothèques open source de **Kaayezi** : valider, normaliser et classer
un numéro de téléphone (type, opérateur, rail Mobile Money, confiance de la
plage) **hors ligne**, sans appeler l'API. Elles embarquent les versions
publiées du référentiel et répondent avec **les mêmes clés** que
`POST /v1/numbers/lookup`.

| Paquet | Registre | Langage | Dossier |
|---|---|---|---|
| `@kaayezi/phone` | npm | TypeScript compilé en ESM, avec ses types, Node 18 ou plus et navigateurs | [`js/`](js/) |
| `kaayezi/phone` | Packagist | PHP 8.1 ou plus | [`php/`](php/) |
| `kaayezi-phone` | PyPI | Python 3.9 ou plus, bibliothèque standard seulement | [`python/`](python/) |

**Aucune dépendance à l'exécution**, dans aucun des trois. **Rien n'est
encore publié** sur ces registres.

### Ce qu'elles promettent

- **Une seule réponse, trois langages.** Les trois recopient le moteur de
  l'API et rejouent les mêmes jeux de conformité ([`conformite/`](conformite/)).
  Un écart entre deux implémentations est un bogue, pas une variante.
- **Le code ne connaît aucun pays.** Tout ce qu'il sait d'un pays vient de
  l'export chargé ; un test refuse tout nom de pays, indicatif ou opérateur
  réel dans le code.
- **On ne dit que ce qu'on sait.** Chaque réponse porte
  `referential_version`, la confiance de la plage et ses sources. `ported`
  vaut toujours `null` hors ligne : seule une vérification réseau sait si un
  numéro a changé d'opérateur. Un ancien format reçoit une `suggestion`,
  jamais une correction silencieuse.
- **Le numéro ne fait que passer** : aucune écriture, aucun journal, aucun
  appel réseau pendant une recherche.

### Les données

[`donnees/`](donnees/) tient les versions embarquées, une par pays, sous
licence **CC BY 4.0** ([`donnees/LICENSE`](donnees/LICENSE)). **Aucune
version n'y est encore** : la première publication du référentiel
camerounais y entrera par [`outils/recuperer_version.py`](outils/recuperer_version.py),
empreinte SHA-256 vérifiée, puis [`outils/embarquer.py`](outils/embarquer.py)
la recopiera dans les trois paquets. Les tests tournent sur deux pays
fictifs, `XA` et `XB` (indicatifs `+990` et `+997`).

Les données ne se corrigent **jamais par demande de fusion** : par un
signalement (`POST /v1/reports`) ou par le rôle de correspondant d'un pays
([CONTRIBUTING](CONTRIBUTING.md)).

### Exemple

```js
import { Referential } from "@kaayezi/phone";
import { readFileSync } from "node:fs";

const referential = new Referential([readFileSync("conformite/exports/XA.json", "utf8")]);
referential.lookup("+990 70 00 00 00");
// { valid: true, country: "XA", e164: "+99070000000", type: "mobile",
//   operator: { code: "alpha", … }, mobile_money: { rail: "ALPHA_MONEY_XA", … },
//   ported: null, referential_version: "XA 2026.11.1", … }
```

Une fois une version publiée embarquée, `lookup(number, country)` la lit
directement, et `embeddedVersions()` dit laquelle. Chaque paquet a son
README : [JavaScript](js/README.md), [PHP](php/README.md), [Python](python/README.md).

### Tester

```bash
sh outils/tout_tester.sh
```

Rien à installer : PHP 8.1 ou plus, Node 22.18 ou plus (il lit le
TypeScript tel quel), Python 3.9 ou plus.

### Licences

Le code est sous licence **MIT** ([`LICENSE`](LICENSE)) ; les données
embarquées sous **CC BY 4.0** ([`donnees/LICENSE`](donnees/LICENSE)).

## English

The open source libraries of **Kaayezi**: validate, normalize and classify a
phone number (type, operator, Mobile Money rail, range confidence)
**offline**, without calling the API. They embed the published versions of
the referential and answer with **the same keys** as
`POST /v1/numbers/lookup`.

| Package | Registry | Language | Folder |
|---|---|---|---|
| `@kaayezi/phone` | npm | TypeScript compiled to ESM, with types, Node 18+ and browsers | [`js/`](js/) |
| `kaayezi/phone` | Packagist | PHP 8.1+ | [`php/`](php/) |
| `kaayezi-phone` | PyPI | Python 3.9+, standard library only | [`python/`](python/) |

**No runtime dependency** in any of them. **Nothing is published yet** on
these registries.

### What they promise

- **One answer, three languages.** All three port the API engine and replay
  the same conformance sets ([`conformite/`](conformite/)). A difference
  between two implementations is a bug, not a variant.
- **The code knows no country.** Everything it knows about a country comes
  from the loaded export; a test rejects any real country name, calling code
  or operator in the code.
- **We only say what we know.** Every answer carries `referential_version`,
  the range confidence and its sources. `ported` is always `null` offline:
  only a network check knows whether a number changed operator. A legacy
  format gets a `suggestion`, never a silent correction.
- **The number only passes through**: no write, no log, no network call
  during a lookup.

### The data

[`donnees/`](donnees/) holds the embedded versions, one per country, under
**CC BY 4.0** ([`donnees/LICENSE`](donnees/LICENSE)). **No version is there
yet**: the first publication of the Cameroonian referential will enter
through [`outils/recuperer_version.py`](outils/recuperer_version.py), SHA-256
checked, then [`outils/embarquer.py`](outils/embarquer.py) will copy it into
the three packages. Tests run on two fictitious countries, `XA` and `XB`
(calling codes `+990` and `+997`).

Data is **never corrected through a pull request**: through a report
(`POST /v1/reports`) or the country correspondent role
([CONTRIBUTING](CONTRIBUTING.md)).

### Test

```bash
sh outils/tout_tester.sh
```

Nothing to install: PHP 8.1+, Node 22.18+ (it reads TypeScript as is),
Python 3.9+.

### Licenses

Code under the **MIT** License ([`LICENSE`](LICENSE)); embedded data under
**CC BY 4.0** ([`donnees/LICENSE`](donnees/LICENSE)).
