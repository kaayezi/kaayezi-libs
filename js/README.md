# kaayezi-phone

[Français](#français) · [English](#english)

## Français

Valider, normaliser et classer un numéro de téléphone **hors ligne** :
type, opérateur, rail Mobile Money et confiance de la plage, avec le
référentiel ouvert de Kaayezi. Aucun appel réseau, aucune clé d'API, aucun
compte.

ESM avec ses types, aucune dépendance. Node 18 ou plus, navigateurs et
empaqueteurs.

> **Préversion 0.1.0.** Le paquet embarque un seul pays, le Cameroun, dans
> la version `CM 2026.11.0` du référentiel, datée du 2026-11-24 : **la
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
npm install kaayezi-phone
```

```ts
import { lookup, embeddedVersions } from "kaayezi-phone";

embeddedVersions(); // les pays embarqués et leur version du référentiel

const answer = lookup(saisie, "CM"); // pays ISO 3166-1 alpha-2, facultatif si la saisie commence par +
if (answer.valid) {
  enregistrer(answer.e164);
} else if (answer.suggestion) {
  proposer(answer.suggestion); // jamais appliquée d'office
} else {
  refuser(answer.reason); // un code stable, jamais traduit
}
```

### La réponse

Les mêmes clés que l'API Kaayezi (`POST /v1/numbers/lookup`), toujours
toutes, dans le même ordre : `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`. `null` quand on
ne sait pas.

- Branchez-vous sur `reason` et `warnings`, des codes stables.
- `ported` vaut toujours `null` hors ligne : « on ne sait pas », jamais
  « non porté ».
- `operator` et `mobile_money` se déduisent du préfixe (`basis: "prefix"`) ;
  `range.confidence` dit ce que vaut cette déduction.

Tous les codes, leur sens et les règles d'usage sont dans
[`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/js/llms.txt), livré avec le paquet.

### Les données

Le référentiel est **dans le paquet** : rien à télécharger, rien à
configurer. Chaque publication du référentiel donne une nouvelle version du
paquet ; tenez-le à jour (Dependabot, Renovate). Pour des données plus
fraîches que votre version, chargez un export publié (format 1) :

```ts
import { Referential } from "kaayezi-phone";

const referential = new Referential([texteJsonDeLExport]); // un export par pays, texte ou objet
referential.lookup(saisie, "CM");
```

Un export invalide lève `InvalidExportError`, et rien n'est chargé.

### Licences

Code sous licence MIT. Données sous CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)) : citez « Kaayezi » et la version du
référentiel. Une donnée fausse se signale à Kaayezi ; elle ne se corrige
pas dans le paquet.

## English

Validate, normalize and classify a phone number **offline**: type,
operator, Mobile Money rail and range confidence, from the Kaayezi open
referential. No network call, no API key, no account.

ESM with types, no dependency. Node 18+, browsers and bundlers.

> **Preview 0.1.0.** The package embeds a single country, Cameroon, in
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
npm install kaayezi-phone
```

```ts
import { lookup, embeddedVersions } from "kaayezi-phone";

embeddedVersions(); // the embedded countries and their referential version

const answer = lookup(input, "CM"); // ISO 3166-1 alpha-2, optional when the input starts with +
if (answer.valid) {
  save(answer.e164);
} else if (answer.suggestion) {
  propose(answer.suggestion); // never applied silently
} else {
  reject(answer.reason); // a stable code, never translated
}
```

### The answer

The same keys as the Kaayezi API (`POST /v1/numbers/lookup`), always all of
them, in the same order: `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`. `null` when
unknown.

- Branch on `reason` and `warnings`, stable codes.
- `ported` is always `null` offline: "unknown", never "not ported".
- `operator` and `mobile_money` come from the prefix (`basis: "prefix"`);
  `range.confidence` says how far to trust that.

Every code, its meaning and the usage rules are in [`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/js/llms.txt),
shipped with the package.

### The data

The referential is **inside the package**: nothing to download, nothing to
configure. Every referential publication yields a new package version; keep
it up to date (Dependabot, Renovate). For data fresher than your version,
load a published export (format 1):

```ts
import { Referential } from "kaayezi-phone";

const referential = new Referential([exportJsonText]); // one export per country, text or object
referential.lookup(input, "CM");
```

An invalid export throws `InvalidExportError`, and nothing is loaded.

### Licenses

Code under the MIT License. Data under CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)): credit "Kaayezi" and the referential
version. Wrong data is reported to Kaayezi; it is not patched in the
package.
