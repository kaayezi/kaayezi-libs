<?php

declare(strict_types=1);

namespace Kaayezi\Phone;

/**
 * Le moteur de Kaayezi, hors ligne : une saisie et des versions publiées du
 * référentiel entrent, la réponse de `POST /v1/numbers/lookup` sort, avec
 * les mêmes clés dans le même ordre. Son comportement est celui que fixent
 * les jeux de conformité du dépôt (conformite/) : tout écart avec eux est
 * un bogue.
 *
 * Aucun pays dans ce code : tout vient des exports chargés. Aucune
 * entrée-sortie pendant une recherche, aucun journal : le numéro ne fait
 * que passer.
 */
final class Referential
{
    /** @var array<string, CountryExport> par code pays */
    private array $byCountry = [];

    /** @var array<string, CountryExport> par indicatif */
    private array $byCallingCode = [];

    /** @param  iterable<CountryExport>  $exports  une version par pays */
    public function __construct(iterable $exports)
    {
        foreach ($exports as $export) {
            if (isset($this->byCountry[$export->country])) {
                throw new InvalidExport("Two exports for {$export->country}: one per country.");
            }
            if (isset($this->byCallingCode[$export->callingCode])) {
                // Le format 1 ne sait pas départager deux pays d'un même indicatif.
                throw new InvalidExport("Calling code {$export->callingCode} is shared by {$export->country} and {$this->byCallingCode[$export->callingCode]->country}.");
            }
            $this->byCountry[$export->country] = $export;
            $this->byCallingCode[$export->callingCode] = $export;
        }
    }

    /** @param  iterable<string>  $documents  le texte JSON de chaque export */
    public static function fromJson(iterable $documents): self
    {
        $exports = [];
        foreach ($documents as $json) {
            $exports[] = CountryExport::fromJson($json);
        }

        return new self($exports);
    }

    /** @param  iterable<string>  $paths  un fichier d'export par pays */
    public static function fromFiles(iterable $paths): self
    {
        $documents = [];
        foreach ($paths as $path) {
            $json = @file_get_contents($path);
            if ($json === false) {
                throw new InvalidExport("Export file unreadable: {$path}");
            }
            $documents[] = $json;
        }

        return self::fromJson($documents);
    }

    /** Les versions embarquées dans le paquet (donnees/), chargées une fois. */
    public static function embedded(): self
    {
        static $referential = null;

        return $referential ??= self::fromFiles(array_map(
            static fn (array $entry): string => self::dataDirectory().'/'.$entry['file'],
            self::manifest()['exports'],
        ));
    }

    /**
     * Ce que le paquet embarque : pays, version, empreinte SHA-256 du fichier,
     * date et origine (« publication », ou « seed » : la graine compilée,
     * embarquée en préversion 0.x seulement).
     *
     * @return list<array{country: string, version: string, sha256: string, published_at: string, origin: string}>
     */
    public static function embeddedVersions(): array
    {
        return array_map(static fn (array $entry): array => [
            'country' => $entry['country'],
            'version' => $entry['version'],
            'sha256' => $entry['sha256'],
            'published_at' => $entry['published_at'],
            'origin' => $entry['origin'],
        ], self::manifest()['exports']);
    }

    /** Raccourci : chercher dans les versions embarquées. */
    public static function lookupEmbedded(string $number, ?string $country = null): array
    {
        return self::embedded()->lookup($number, $country);
    }

    /** @return list<string> les pays chargés */
    public function countries(): array
    {
        return array_keys($this->byCountry);
    }

    /**
     * La réponse pour une saisie : `valid`, `reason`, `country`, `e164`,
     * `operator`, `mobile_money`, `ported` (toujours null hors ligne),
     * `referential_version`… Les clés de `POST /v1/numbers/lookup`.
     *
     * @param  string|null  $country  le pays d'une saisie nationale (ISO, deux lettres)
     * @return array<string, mixed>
     */
    public function lookup(string $number, ?string $country = null): array
    {
        // trim() de PHP, sans plus : les autres implémentations retirent les mêmes caractères.
        $raw = trim($number, " \t\n\r\0\x0B");
        if ($raw === '') {
            return self::result($number, 'EMPTY_INPUT');
        }
        if (preg_match('/^\+?[\d\s\-.()\/]+$/u', $raw) !== 1) {
            return self::result($number, 'INVALID_CHARACTERS');
        }
        $digits = (string) preg_replace('/[^0-9]/', '', $raw);
        if ($digits === '') {
            return self::result($number, 'EMPTY_INPUT');
        }

        $context = null;
        if ($country !== null) {
            // Majuscules ASCII seulement, quelle que soit la locale (strtoupper en dépend avant PHP 8.2).
            $context = $this->byCountry[strtr($country, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')] ?? null;
            if ($context === null) {
                return self::result($number, 'COUNTRY_UNKNOWN');
            }
        }

        $international = str_starts_with($raw, '+');
        if (! $international && $context !== null) {
            foreach ($context->internationalPrefixes as $prefix) {
                if (str_starts_with($digits, $prefix)) {
                    $international = true;
                    $digits = substr($digits, strlen($prefix));
                    break;
                }
            }
        }

        $warnings = [];
        if ($international) {
            $export = $this->byCallingCodeOf($digits);
            if ($export === null) {
                return self::result($number, 'COUNTRY_UNKNOWN');
            }
            if ($context !== null && $context !== $export) {
                $warnings[] = 'COUNTRY_FROM_CALLING_CODE';
            }
            $digits = substr($digits, strlen($export->callingCode));
            if (self::removable($export, $digits, $export->trunkPrefix)) {
                $digits = substr($digits, strlen((string) $export->trunkPrefix));
                $warnings[] = 'TRUNK_PREFIX_IN_INTERNATIONAL';
            }
        } elseif ($context === null) {
            return self::result($number, 'COUNTRY_REQUIRED');
        } else {
            $export = $context;
            if (self::removable($export, $digits, $export->callingCode)) {
                // L'indicatif tapé sans « + » : retiré seulement si le reste a encore une longueur nationale.
                $digits = substr($digits, strlen($export->callingCode));
            } elseif ($export->trunkPrefix !== null && str_starts_with($digits, $export->trunkPrefix)
                && $export->allows(strlen($digits) - strlen($export->trunkPrefix))) {
                $digits = substr($digits, strlen($export->trunkPrefix));
            } elseif ($export->trunkPrefix === null && str_starts_with($digits, '0')
                && $export->allows(strlen($digits) - 1) && ! $export->allows(strlen($digits))) {
                // Le réflexe d'un autre pays : un 0 devant. On le dit, on ne corrige pas.
                return self::result($number, 'UNEXPECTED_LEADING_ZERO', $export, suggestion: $export->e164(substr($digits, 1)));
            }
        }

        return self::classify($number, $export, $digits, $warnings);
    }

    /**
     * @param  list<string>  $warnings
     * @return array<string, mixed>
     */
    private static function classify(string $input, CountryExport $export, string $national, array $warnings): array
    {
        $length = strlen($national);
        $fail = static fn (string $reason, ?array $range = null, ?string $suggestion = null, ?string $type = null): array => self::result($input, $reason, $export, $national, $type, $range, $suggestion, $warnings);
        $min = $export->lengths[0];
        $max = $export->lengths[count($export->lengths) - 1];

        if ($length < $min && $export->isShortCode($national)) {
            return $fail('SHORT_CODE', type: 'short_code');
        }
        $suggestion = $export->legacySuggestion($national);
        if ($suggestion !== null) {
            return $fail('LEGACY_FORMAT', suggestion: $export->e164($suggestion));
        }
        if ($length < $min) {
            return $fail('NUMBER_TOO_SHORT');
        }
        if ($length > $max) {
            return $fail('NUMBER_TOO_LONG');
        }
        if (! $export->allows($length)) {
            return $fail('INVALID_LENGTH');
        }

        $range = $export->rangeFor($national);
        if ($range === null) {
            return $fail('RANGE_UNKNOWN');
        }
        if ($range['lengths'] !== null && ! in_array($length, $range['lengths'], true)) {
            return $fail('INVALID_LENGTH', $range, type: $range['type']);
        }
        if ($range['confidence'] === 'unassigned') {
            return $fail('RANGE_UNASSIGNED', $range, type: $range['type']);
        }

        if ($range['confidence'] === 'observed') {
            $warnings[] = 'RANGE_NOT_IN_REGULATOR_PLAN';
        } elseif ($range['confidence'] === 'contested') {
            $warnings[] = 'SOURCES_DISAGREE';
        }
        $state = $range['operator'] !== null ? $export->operators[$range['operator']]['state'] : 'active';
        $stateWarning = ['troubled' => 'OPERATOR_TROUBLED', 'closed' => 'OPERATOR_CLOSED', 'absorbed' => 'OPERATOR_ABSORBED'][$state] ?? null;
        if ($stateWarning !== null) {
            $warnings[] = $stateWarning;
        }

        return self::result($input, null, $export, $national, $range['type'], $range, null, $warnings);
    }

    /**
     * La forme publique : toutes les clés, toujours, dans cet ordre ; null
     * quand on ne sait pas. `ported` reste null tant que le réseau n'a pas été
     * interrogé, jamais false.
     *
     * @param  array{prefix: string, type: string, operator: ?string, confidence: string, sources: list<string>, lengths: ?list<int>}|null  $range
     * @param  list<string>  $warnings
     * @return array<string, mixed>
     */
    private static function result(
        string $input,
        ?string $reason,
        ?CountryExport $export = null,
        ?string $national = null,
        ?string $type = null,
        ?array $range = null,
        ?string $suggestion = null,
        array $warnings = [],
    ): array {
        $valid = $reason === null;
        $operator = $range !== null && $range['operator'] !== null && $export !== null ? $export->operators[$range['operator']] : null;

        return [
            'input' => $input,
            'valid' => $valid,
            'reason' => $reason,
            'country' => $export?->country,
            'flag' => $export === null ? null : self::flag($export->country),
            'e164' => $valid && $export !== null ? $export->e164((string) $national) : null,
            'national' => $national,
            'display' => $valid && $export !== null ? $export->display((string) $national) : null,
            'type' => $type,
            'range' => $range === null ? null : [
                'prefix' => $range['prefix'],
                'confidence' => $range['confidence'],
                'sources' => $range['sources'],
            ],
            'operator' => $operator === null ? null : [
                'code' => $operator['code'],
                'name' => $operator['name'],
                'state' => $operator['state'],
                'basis' => 'prefix',
            ],
            'mobile_money' => $valid && $type === 'mobile' && $operator !== null && $operator['momo_rail'] !== null
                ? ['rail' => $operator['momo_rail'], 'basis' => 'prefix']
                : null,
            'ported' => null,
            'suggestion' => $suggestion,
            'warnings' => $warnings,
            'referential_version' => $export?->version,
        ];
    }

    /**
     * Le drapeau en émoji, calculé depuis le code ISO : chaque lettre devient
     * son symbole indicateur régional (U+1F1E6 pour A), écrit octet par octet
     * pour se passer de mbstring.
     */
    private static function flag(string $iso2): ?string
    {
        if (preg_match('/^[A-Z]{2}$/', $iso2) !== 1) {
            return null;
        }

        return "\xF0\x9F\x87".chr(0xA6 + ord($iso2[0]) - 65)."\xF0\x9F\x87".chr(0xA6 + ord($iso2[1]) - 65);
    }

    /** Le pays dont l'indicatif est le plus long début des chiffres (1 à 3). */
    private function byCallingCodeOf(string $digits): ?CountryExport
    {
        for ($n = 3; $n > 0; $n--) {
            $export = $this->byCallingCode[substr($digits, 0, $n)] ?? null;
            if ($export !== null) {
                return $export;
            }
        }

        return null;
    }

    /** Un début se retire s'il laisse une longueur nationale et que le tout n'en était pas une. */
    private static function removable(CountryExport $export, string $digits, ?string $start): bool
    {
        return $start !== null
            && str_starts_with($digits, $start)
            && $export->allows(strlen($digits) - strlen($start))
            && ! $export->allows(strlen($digits));
    }

    private static function dataDirectory(): string
    {
        return dirname(__DIR__).'/donnees';
    }

    /** @return array{format: int, exports: list<array{country: string, version: string, sha256: string, published_at: string, file: string}>} */
    private static function manifest(): array
    {
        $json = @file_get_contents(self::dataDirectory().'/manifest.json');
        if ($json === false) {
            throw new InvalidExport('Embedded data missing: donnees/manifest.json.');
        }

        return json_decode($json, true, 16, JSON_THROW_ON_ERROR);
    }
}
