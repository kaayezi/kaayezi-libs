# kaayezi-libs/go/phone

[Français](#français) · [English](#english)

## Français

Valider, normaliser et classer un numéro de téléphone **hors ligne** :
type, opérateur, rail Mobile Money et confiance de la plage, avec le
référentiel ouvert de Kaayezi. Aucun appel réseau, aucune clé d'API, aucun
compte.

Go 1.21 ou plus, bibliothèque standard seulement. Le module est
`github.com/kaayezi/kaayezi-libs/go`, le paquet
`github.com/kaayezi/kaayezi-libs/go/phone`.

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
go get github.com/kaayezi/kaayezi-libs/go@latest
```

```go
import "github.com/kaayezi/kaayezi-libs/go/phone"

phone.EmbeddedVersions() // les pays embarqués et leur version du référentiel

answer := phone.Lookup(saisie, "CM") // pays ISO 3166-1 alpha-2, "" si la saisie commence par +
switch {
case answer.Valid:
	enregistrer(answer.E164)
case answer.Suggestion != "":
	proposer(answer.Suggestion) // jamais appliquée d'office
default:
	refuser(answer.Reason) // un code stable, jamais traduit
}
```

### La réponse

Les clés de l'API Kaayezi (`POST /v1/numbers/lookup`), toujours toutes,
dans le même ordre en JSON : `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`.

Une structure `Result` ; `json.Marshal` en donne la réponse de l'API
telle quelle. En Go, **une chaîne vide tient lieu de null** : aucune valeur
connue n'est vide. Seul `National` est un pointeur, car un numéro national
vide est une vraie réponse ; `Range`, `Operator`, `MobileMoney` et `Ported`
valent `nil` quand on ne sait pas. Les codes sont des chaînes typées, avec
leurs constantes (`phone.ReasonLegacyFormat`…).

- Branchez-vous sur `reason` et `warnings`, des codes stables.
- `ported` est toujours inconnu hors ligne : « on ne sait pas », jamais
  « non porté ».
- `operator` et `mobile_money` se déduisent du préfixe (`basis` vaut `prefix`) ;
  `range.confidence` dit ce que vaut cette déduction.

Tous les codes, leur sens et les règles d'usage sont dans
[`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/go/llms.txt), livré avec le paquet.

### Les données

Le référentiel est **dans le paquet** : rien à télécharger, rien à
configurer. Chaque publication du référentiel donne une nouvelle version du
paquet ; tenez-le à jour (Dependabot, Renovate). Pour des données plus
fraîches que votre version, chargez un export publié (format 1) :

```go
referential, err := phone.FromFiles("/chemin/vers/CM.json") // un fichier par pays
referential.Lookup(saisie, "CM")
```

Un export invalide rend une `*phone.InvalidExportError` (`errors.As`), et
rien n'est chargé.

### Licences

Code sous licence MIT. Données sous CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)) : citez « Kaayezi » et la version du
référentiel. Une donnée fausse se signale à Kaayezi ; elle ne se corrige
pas dans le paquet.

## English

Validate, normalize and classify a phone number **offline**: type,
operator, Mobile Money rail and range confidence, from the Kaayezi open
referential. No network call, no API key, no account.

Go 1.21+, standard library only. The module is
`github.com/kaayezi/kaayezi-libs/go`, the package
`github.com/kaayezi/kaayezi-libs/go/phone`.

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
go get github.com/kaayezi/kaayezi-libs/go@latest
```

```go
import "github.com/kaayezi/kaayezi-libs/go/phone"

phone.EmbeddedVersions() // the embedded countries and their referential version

answer := phone.Lookup(userInput, "CM") // ISO 3166-1 alpha-2, "" when the input starts with +
switch {
case answer.Valid:
	save(answer.E164)
case answer.Suggestion != "":
	propose(answer.Suggestion) // never applied silently
default:
	reject(answer.Reason) // a stable code, never translated
}
```

### The answer

The keys of the Kaayezi API (`POST /v1/numbers/lookup`), always all of
them, in the same order in JSON: `input`, `valid`, `reason`, `country`, `flag`,
`e164`, `national`, `display`, `type`, `range`, `operator`, `mobile_money`,
`ported`, `suggestion`, `warnings`, `referential_version`.

A `Result` struct; `json.Marshal` gives the API answer as is. In Go,
**an empty string stands for null**: no known value is empty. Only
`National` is a pointer, because an empty national number is a real
answer; `Range`, `Operator`, `MobileMoney` and `Ported` are `nil` when
unknown. The codes are typed strings, with their constants
(`phone.ReasonLegacyFormat`…).

- Branch on `reason` and `warnings`, stable codes.
- `ported` is always unknown offline: "unknown", never "not ported".
- `operator` and `mobile_money` come from the prefix (`basis` is `prefix`);
  `range.confidence` says how far to trust that.

Every code, its meaning and the usage rules are in [`llms.txt`](https://github.com/kaayezi/kaayezi-libs/blob/main/go/llms.txt),
shipped with the package.

### The data

The referential is **inside the package**: nothing to download, nothing to
configure. Every referential publication yields a new package version; keep
it up to date (Dependabot, Renovate). For data fresher than your version,
load a published export (format 1):

```go
referential, err := phone.FromFiles("/path/to/CM.json") // one file per country
referential.Lookup(userInput, "CM")
```

An invalid export returns a `*phone.InvalidExportError` (`errors.As`),
and nothing is loaded.

### Licenses

Code under the MIT License. Data under CC BY 4.0
([`donnees/LICENSE`](https://github.com/kaayezi/kaayezi-libs/blob/main/donnees/LICENSE)): credit "Kaayezi" and the referential
version. Wrong data is reported to Kaayezi; it is not patched in the
package.
