# kaayezi/phone

Valider, normaliser et classer un numéro de téléphone hors ligne, avec le
référentiel ouvert de Kaayezi. · Validate, normalize and classify a phone
number offline, with the Kaayezi open referential.

PHP 8.1 ou plus, aucune dépendance, aucune extension au-delà du cœur (`json`,
`pcre`). · PHP 8.1+, no dependency, no extension beyond the core (`json`,
`pcre`).

```php
use Kaayezi\Phone\Referential;

// Les versions embarquées dans le paquet · The versions embedded in the package
Referential::embeddedVersions(); // [['country' => …, 'version' => …, 'sha256' => …, 'published_at' => …], …]
Referential::lookupEmbedded('<numéro · number>', '<ISO>');

// Ou vos propres exports (format 1) · Or your own exports (format 1)
$referential = Referential::fromFiles(['/path/to/XA.json']);
$answer = $referential->lookup('+990 70 00 00 00');
$answer['valid'];               // true
$answer['e164'];                // '+99070000000'
$answer['mobile_money'];        // ['rail' => 'ALPHA_MONEY_XA', 'basis' => 'prefix']
$answer['ported'];              // null, toujours hors ligne · always offline
$answer['referential_version']; // 'XA 2026.11.1'
```

La réponse est un tableau aux clés de `POST /v1/numbers/lookup`, dans le
même ordre. Branchez-vous sur `reason` et `warnings` (codes stables, jamais
traduits). · The answer is an array with the keys of
`POST /v1/numbers/lookup`, in the same order. Branch on `reason` and
`warnings` (stable codes, never translated).

Un export invalide lève `Kaayezi\Phone\InvalidExport` : rien n'est chargé. ·
An invalid export throws `Kaayezi\Phone\InvalidExport`: nothing is loaded.

Tests : `php tests/run.php` (sans PHPUnit · no PHPUnit).

Code : MIT. Données embarquées (`donnees/`) : CC BY 4.0. · Code: MIT.
Embedded data (`donnees/`): CC BY 4.0.
