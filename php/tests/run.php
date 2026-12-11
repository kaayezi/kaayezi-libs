<?php

declare(strict_types=1);

/*
 * Les tests de kaayezi/phone, sans PHPUnit : un script que tout PHP 8.1 ou
 * plus exécute tel quel (`php tests/run.php`). Il rejoue chaque cas de
 * conformite/cas/*.json, vérifie l'ordre des clés, la neutralité du code et
 * les données embarquées.
 *
 * KAAYEZI_CONFORMITE désigne un autre dossier de conformité (un jeu plus
 * complet tenu par les mainteneurs, par exemple) ; un jeu dont un export manque est sauté, et dit.
 */

spl_autoload_register(static function (string $class): void {
    $prefix = 'Kaayezi\\Phone\\';
    if (str_starts_with($class, $prefix)) {
        require __DIR__.'/../src/'.substr($class, strlen($prefix)).'.php';
    }
});

use Kaayezi\Phone\InvalidExport;
use Kaayezi\Phone\Referential;

$dossier = getenv('KAAYEZI_CONFORMITE') ?: dirname(__DIR__, 2).'/conformite';
$echecs = [];
$passes = 0;
$sautes = [];

$verifier = static function (bool $ok, string $quoi) use (&$echecs, &$passes): void {
    if ($ok) {
        $passes++;
    } else {
        $echecs[] = $quoi;
    }
};

// 1. Les cas de conformité.
$cas = 0;
foreach (glob($dossier.'/cas/*.json') ?: [] as $fichier) {
    $jeu = json_decode((string) file_get_contents($fichier), true, 64, JSON_THROW_ON_ERROR);
    $chemins = array_map(static fn (string $p): string => "{$dossier}/exports/{$p}.json", $jeu['exports']);
    $manquants = array_filter($chemins, static fn (string $c): bool => ! is_file($c));
    if ($manquants !== []) {
        $sautes[] = basename($fichier).' (export absent : '.implode(', ', array_map('basename', $manquants)).')';
        continue;
    }
    $referentiel = Referential::fromFiles($chemins);
    foreach ($jeu['cases'] as $c) {
        $cas++;
        $reponse = $referentiel->lookup($c['input'], $c['country']);
        $nom = basename($fichier, '.json').' · '.$c['id'];
        $verifier($reponse['input'] === $c['input'], "{$nom} : input");
        foreach ($c['expect'] as $cle => $attendu) {
            $verifier(array_key_exists($cle, $reponse) && $reponse[$cle] === $attendu,
                "{$nom} : clé « {$cle} » vaut ".json_encode($reponse[$cle] ?? null, JSON_UNESCAPED_UNICODE).', attendu '.json_encode($attendu, JSON_UNESCAPED_UNICODE));
        }
    }
}
$verifier($cas > 0, 'aucun cas de conformité rejoué');

// 2. Toujours les mêmes clés, dans le même ordre.
$xa = Referential::fromFiles([$dossier.'/exports/XA.json']);
$cles = ['input', 'valid', 'reason', 'country', 'flag', 'e164', 'national', 'display', 'type', 'range', 'operator',
    'mobile_money', 'ported', 'suggestion', 'warnings', 'referential_version'];
foreach (['70000000', '', '30000000', 'abc', '+1'] as $saisie) {
    $verifier(array_keys($xa->lookup($saisie, 'XA')) === $cles, "ordre des clés pour « {$saisie} »");
}

// 3. Un export invalide est refusé, en entier.
foreach (['{"format": 2}', '[]', 'pas du json'] as $document) {
    try {
        Referential::fromJson([$document]);
        $verifier(false, "export invalide accepté : {$document}");
    } catch (InvalidExport) {
        $verifier(true, '');
    }
}

// 4. La neutralité : le code ne nomme aucun pays, aucun indicatif, aucun opérateur réel.
foreach (glob(__DIR__.'/../src/*.php') ?: [] as $source) {
    $trouve = [];
    $verifier(preg_match('/\b(CM|237|camtel|mtn|orange|nexttel|viettel|MOMO|cameroun|cameroon)\b/i', (string) file_get_contents($source), $trouve) === 0,
        basename($source).' contient « '.($trouve[0] ?? '').' »');
}

// 5. Les données embarquées : chaque fichier a l'empreinte que dit le manifeste, et se charge.
$manifeste = json_decode((string) file_get_contents(__DIR__.'/../donnees/manifest.json'), true, 16, JSON_THROW_ON_ERROR);
foreach ($manifeste['exports'] as $entree) {
    $chemin = __DIR__.'/../donnees/'.$entree['file'];
    $verifier(is_file($chemin) && hash_file('sha256', $chemin) === $entree['sha256'], "empreinte de {$entree['file']}");
}
$verifier(count(Referential::embedded()->countries()) === count($manifeste['exports']), 'chargement des données embarquées');
$verifier(Referential::embeddedVersions() === array_map(static fn (array $e): array => [
    'country' => $e['country'], 'version' => $e['version'], 'sha256' => $e['sha256'], 'published_at' => $e['published_at'],
    'origin' => $e['origin'],
], $manifeste['exports']), 'embeddedVersions()');

echo 'PHP '.PHP_VERSION." · {$cas} cas de conformité, {$passes} vérifications réussies, ".count($echecs)." échec(s)\n";
foreach ($sautes as $saute) {
    echo "  sauté : {$saute}\n";
}
foreach ($echecs as $echec) {
    echo "  ÉCHEC {$echec}\n";
}
exit($echecs === [] ? 0 : 1);
