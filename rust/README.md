# kaayezi-phone (Rust)

[Français](#français) · [English](#english)

## Français

Valider, normaliser et classer un numéro de téléphone **hors ligne** :
type, opérateur, rail Mobile Money et confiance de la plage, avec le
référentiel ouvert de Kaayezi. Aucun appel réseau, aucune clé d'API, aucun
compte.

Rust 1.70 ou plus, aucune dépendance, aucun `unsafe`. La caisse s'appelle
`kaayezi-phone`, la bibliothèque `kaayezi_phone`.

> **Préversion.** Chaque version 0.x embarque un seul pays, le Cameroun,
> dans la version `CM 2026.11.0` du référentiel, datée du 2026-11-24 : **la
> graine** (`origin: "seed"`), compilée depuis le plan de numérotation du
> régulateur, des bases publiques et deux observations de terrain, **avant
> toute vérification de terrain**. Sur ses 108 préfixes, aucun n'est
> `assigned` : 63 sont `regulator_only` (le plan du régulateur seul,
> plausible mais non confirmé), 32 `contested`, 11 `unassigned`, 2
> `observed`. Lisez `range.confidence` avant de vous fier à `operator`, et
> ne routez pas d'argent sur ce seul résultat. La forme de la réponse peut
> encore changer avant la 1.0 ; chaque version du référentiel que Kaayezi
> publiera arrivera par une nouvelle version du paquet.

```bash
cargo add kaayezi-phone
```

```rust
use kaayezi_phone::{embedded_versions, lookup};

embedded_versions(); // les pays embarqués et leur version du référentiel

let answer = lookup(saisie, Some("CM")); // pays ISO 3166-1 alpha-2, None si la saisie commence par +
if answer.valid {
    enregistrer(answer.e164.unwrap());
} else if let Some(suggestion) = answer.suggestion {
    proposer(suggestion); // jamais appliquée d'office
} else {
    refuser(answer.reason.unwrap()); // un code stable, jamais traduit
}
```

### La réponse

Les clés de l'API Kaayezi (`POST /v1/numbers/lookup`), toujours toutes,
dans le même ordre en JSON : `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`.

Une structure `LookupResult` (`None` quand on ne sait pas), et
`to_json()` pour la réponse de l'API telle quelle. Les codes sont des
énumérations `#[non_exhaustive]` ; `as_str()` donne le code stable. La clé
`type` s'écrit `r#type` en Rust.

- Branchez-vous sur `reason` et `warnings`, des codes stables.
- `ported` est toujours inconnu hors ligne : « on ne sait pas », jamais
  « non porté ».
- `operator` et `mobile_money` se déduisent du préfixe (`basis` vaut `prefix`) ;
  `range.confidence` dit ce que vaut cette déduction.

Tous les codes, leur sens et les règles d'usage sont dans
[`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/rust/llms.txt), livré avec le paquet.

### Les données

Le référentiel est **dans le paquet** : rien à télécharger, rien à
configurer. Chaque publication du référentiel donne une nouvelle version du
paquet ; tenez-le à jour (Dependabot, Renovate). Pour des données plus
fraîches que votre version, chargez un export publié (format 1) :

```rust
use kaayezi_phone::Referential;

let referential = Referential::from_files(["/chemin/vers/CM.json"])?; // un fichier par pays
referential.lookup(saisie, Some("CM"));
```

Un export invalide rend `Err(InvalidExportError)`, et rien n'est chargé.

### Licences

Code sous licence MIT. Données sous CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)) : citez « Kaayezi » et la version du
référentiel. Une donnée fausse se signale à Kaayezi ; elle ne se corrige
pas dans le paquet.

## English

Validate, normalize and classify a phone number **offline**: type,
operator, Mobile Money rail and range confidence, from the Kaayezi open
referential. No network call, no API key, no account.

Rust 1.70+, no dependency, no `unsafe`. The crate is `kaayezi-phone`, the
library `kaayezi_phone`.

> **Preview.** Every 0.x release embeds a single country, Cameroon, in
> referential version `CM 2026.11.0`, dated 2026-11-24: **the seed**
> (`origin: "seed"`), compiled from the regulator's numbering plan, public
> databases and two field observations, **before any field verification**.
> Of its 108 prefixes, none is `assigned`: 63 are `regulator_only` (the
> regulator's plan only: plausible, not confirmed), 32 `contested`, 11
> `unassigned`, 2 `observed`. Read `range.confidence` before trusting
> `operator`, and do not route money on this result alone. The answer shape
> may still change before 1.0; every referential version Kaayezi publishes
> will arrive in a new release of the package.

```bash
cargo add kaayezi-phone
```

```rust
use kaayezi_phone::{embedded_versions, lookup};

embedded_versions(); // the embedded countries and their referential version

let answer = lookup(user_input, Some("CM")); // ISO 3166-1 alpha-2, None when the input starts with +
if answer.valid {
    save(answer.e164.unwrap());
} else if let Some(suggestion) = answer.suggestion {
    propose(suggestion); // never applied silently
} else {
    reject(answer.reason.unwrap()); // a stable code, never translated
}
```

### The answer

The keys of the Kaayezi API (`POST /v1/numbers/lookup`), always all of
them, in the same order in JSON: `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`.

A `LookupResult` struct (`None` when unknown), and `to_json()` for the
API answer as is. The codes are `#[non_exhaustive]` enums; `as_str()` gives
the stable code. The `type` key is `r#type` in Rust.

- Branch on `reason` and `warnings`, stable codes.
- `ported` is always unknown offline: "unknown", never "not ported".
- `operator` and `mobile_money` come from the prefix (`basis` is `prefix`);
  `range.confidence` says how far to trust that.

Every code, its meaning and the usage rules are in [`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/rust/llms.txt),
shipped with the package.

### The data

The referential is **inside the package**: nothing to download, nothing to
configure. Every referential publication yields a new package version; keep
it up to date (Dependabot, Renovate). For data fresher than your version,
load a published export (format 1):

```rust
use kaayezi_phone::Referential;

let referential = Referential::from_files(["/path/to/CM.json"])?; // one file per country
referential.lookup(user_input, Some("CM"));
```

An invalid export returns `Err(InvalidExportError)`, and nothing is loaded.

### Licenses

Code under the MIT License. Data under CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)): credit "Kaayezi" and the referential
version. Wrong data is reported to Kaayezi; it is not patched in the
package.
