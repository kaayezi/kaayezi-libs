# @kaayezi/phone

Valider, normaliser et classer un numéro de téléphone hors ligne, avec le
référentiel ouvert de Kaayezi. · Validate, normalize and classify a phone
number offline, with the Kaayezi open referential.

ESM, types inclus, aucune dépendance. Node 18 ou plus, navigateurs,
empaqueteurs. · ESM, types included, no dependency. Node 18+, browsers,
bundlers.

```js
import { lookup, embeddedVersions, Referential } from "@kaayezi/phone";

// Les versions embarquées dans le paquet · The versions embedded in the package
embeddedVersions(); // [{ country, version, sha256, published_at }, …]
lookup("<numéro · number>", "<ISO>");

// Ou vos propres exports (format 1) · Or your own exports (format 1)
const referential = new Referential([exportJsonText]);
const answer = referential.lookup("+990 70 00 00 00");
answer.valid;               // true
answer.e164;                // "+99070000000"
answer.mobile_money;        // { rail: "ALPHA_MONEY_XA", basis: "prefix" }
answer.ported;              // null, toujours hors ligne · always offline
answer.referential_version; // "XA 2026.11.1"
```

La réponse a les clés de `POST /v1/numbers/lookup`, dans le même ordre :
`input`, `valid`, `reason`, `country`, `flag`, `e164`, `national`,
`display`, `type`, `range`, `operator`, `mobile_money`, `ported`,
`suggestion`, `warnings`, `referential_version`. Branchez-vous sur `reason`
et `warnings` (codes stables, jamais traduits). · The answer has the keys of
`POST /v1/numbers/lookup`, in the same order. Branch on `reason` and
`warnings` (stable codes, never translated).

Un export invalide lève `InvalidExportError` : rien n'est chargé. · An
invalid export throws `InvalidExportError`: nothing is loaded.

Code : MIT. Données embarquées (`donnees/`) : CC BY 4.0. · Code: MIT.
Embedded data (`donnees/`): CC BY 4.0.
