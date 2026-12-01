<?php

declare(strict_types=1);

namespace Kaayezi\Phone;

/**
 * Une version publiée du référentiel d'un pays, lue depuis son export
 * (format 1). Recopie de Export dans le moteur de kaayezi-api : la lecture
 * refuse tout ce qui s'écarte du format (InvalidExport), plutôt que de
 * répondre avec une table à moitié lue.
 *
 * @internal Les champs publics servent à Referential, pas aux appelants.
 */
final class CountryExport
{
    public const FORMAT = 1;

    public const RANGE_TYPES = ['mobile', 'fixed_line', 'special'];

    public const CONFIDENCES = ['assigned', 'observed', 'regulator_only', 'contested', 'unassigned'];

    public const SOURCES = ['network', 'operator', 'regulator', 'field', 'public_database', 'user_report'];

    public const OPERATOR_STATES = ['active', 'troubled', 'closed', 'absorbed'];

    /**
     * @param  list<int>  $lengths  longueurs nationales, croissantes
     * @param  list<string>  $internationalPrefixes  le plus long d'abord
     * @param  array<int, list<int>>  $displayGroups
     * @param  list<array{length: int, prepend: list<array{starts_with: list<string>, add: string}>}>  $legacy
     * @param  list<string>  $shortCodes
     * @param  array<string, array{code: string, name: string, state: string, absorbed_by: ?string, momo_rail: ?string}>  $operators
     * @param  array<string, array{prefix: string, type: string, operator: ?string, confidence: string, sources: list<string>, lengths: ?list<int>}>  $ranges
     */
    private function __construct(
        public readonly string $country,
        public readonly string $version,
        public readonly string $callingCode,
        public readonly array $lengths,
        public readonly ?string $trunkPrefix,
        public readonly array $internationalPrefixes,
        public readonly array $displayGroups,
        public readonly array $legacy,
        public readonly array $shortCodes,
        public readonly array $operators,
        public readonly array $ranges,
        public readonly int $longestPrefix,
    ) {}

    public static function fromJson(string $json): self
    {
        try {
            $data = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new InvalidExport('Export: not valid JSON ('.$e->getMessage().').', 0, $e);
        }
        if (! is_array($data)) {
            throw new InvalidExport('Export: the document is not a JSON object.');
        }

        return self::fromArray($data);
    }

    /** @param  array<string, mixed>  $d */
    public static function fromArray(array $d): self
    {
        $country = is_string($d['country'] ?? null) ? $d['country'] : '?';
        $require = static function (bool $ok, string $path, string $problem) use ($country): void {
            if (! $ok) {
                throw new InvalidExport("Export {$country}: {$path} {$problem}.");
            }
        };

        $require(($d['format'] ?? null) === self::FORMAT, 'format', 'must be '.self::FORMAT);
        $require(preg_match('/^[A-Z]{2}$/', $country) === 1, 'country', 'must be a two-letter ISO code');
        $require(is_string($d['version'] ?? null) && $d['version'] !== '', 'version', 'is required');

        $r = $d['rules'] ?? null;
        $require(is_array($r), 'rules', 'is required');
        $callingCode = $r['calling_code'] ?? null;
        $require(is_string($callingCode) && preg_match('/^[1-9]\d{0,2}$/', $callingCode) === 1, 'rules.calling_code', 'must be 1 to 3 digits');

        $lengths = $r['national_lengths'] ?? null;
        $require(self::positiveInts($lengths), 'rules.national_lengths', 'must be a list of positive integers');
        $lengths = array_values(array_unique($lengths));
        sort($lengths);

        $trunk = $r['trunk_prefix'] ?? null;
        $require($trunk === null || self::digits($trunk), 'rules.trunk_prefix', 'must be null or digits');

        $international = $r['international_prefixes'] ?? null;
        $require(is_array($international) && $international !== [] && array_is_list($international)
            && self::all($international, self::digits(...)), 'rules.international_prefixes', 'must be a list of digit prefixes');
        // Le plus long d'abord : 010 ne doit pas se lire 0 suivi de 10.
        usort($international, static fn (string $a, string $b): int => strlen($b) <=> strlen($a));

        $groups = [];
        foreach ($r['display_groups'] ?? [] as $length => $split) {
            $require(self::positiveInts($split) && array_sum($split) === (int) $length,
                "rules.display_groups.{$length}", 'must split exactly this length');
            $groups[(int) $length] = $split;
        }

        $legacy = [];
        foreach ($r['legacy'] ?? [] as $i => $rule) {
            $length = $rule['length'] ?? null;
            $require(is_int($length) && $length > 0 && ! in_array($length, $lengths, true),
                "rules.legacy.{$i}.length", 'must be a length that is no longer allowed');
            $prepend = [];
            foreach ($rule['prepend'] ?? [] as $j => $add) {
                $startsWith = $add['starts_with'] ?? null;
                $require(is_array($startsWith) && self::all($startsWith, self::digits(...)) && self::digits($add['add'] ?? null),
                    "rules.legacy.{$i}.prepend.{$j}", 'must give starts_with (a list) and add (digits)');
                $prepend[] = ['starts_with' => array_values($startsWith), 'add' => $add['add']];
            }
            $require($prepend !== [], "rules.legacy.{$i}.prepend", 'is empty');
            $legacy[] = ['length' => $length, 'prepend' => $prepend];
        }

        $shortCodes = $r['short_codes'] ?? [];
        $require(is_array($shortCodes) && self::all($shortCodes, static fn ($m): bool => is_string($m) && preg_match('/^[0-9XYZ]+$/', $m) === 1),
            'rules.short_codes', 'must be a list of patterns (digits, X, Y, Z)');

        $operators = [];
        foreach ($d['operators'] ?? [] as $code => $o) {
            $code = (string) $code;
            $require(is_string($o['name'] ?? null), "operators.{$code}.name", 'is required');
            $require(in_array($o['state'] ?? null, self::OPERATOR_STATES, true), "operators.{$code}.state", 'is unknown');
            $operators[$code] = [
                'code' => $code, 'name' => $o['name'], 'state' => $o['state'],
                'absorbed_by' => $o['absorbed_by'] ?? null, 'momo_rail' => $o['momo_rail'] ?? null,
            ];
        }
        foreach ($operators as $o) {
            $require($o['absorbed_by'] === null || isset($operators[$o['absorbed_by']]), "operators.{$o['code']}.absorbed_by", 'names a missing operator');
        }

        $ranges = [];
        $longest = 0;
        $source = $d['ranges'] ?? null;
        $require(is_array($source) && $source !== [], 'ranges', 'is required');
        foreach ($source as $prefix => $p) {
            $prefix = (string) $prefix;
            $path = "ranges.{$prefix}";
            $require(self::digits($prefix), $path, 'is not a digit prefix');
            $require(in_array($p['type'] ?? null, self::RANGE_TYPES, true), "{$path}.type", 'is unknown');
            $require(in_array($p['confidence'] ?? null, self::CONFIDENCES, true), "{$path}.confidence", 'is unknown');
            $op = $p['operator'] ?? null;
            $require($op === null || isset($operators[$op]), "{$path}.operator", 'names a missing operator');
            $sources = $p['sources'] ?? [];
            $require(is_array($sources) && self::all($sources, static fn ($s): bool => in_array($s, self::SOURCES, true)), "{$path}.sources", 'contains an unknown kind');
            $rangeLengths = $p['lengths'] ?? null;
            $require($rangeLengths === null || (self::positiveInts($rangeLengths) && array_diff($rangeLengths, $lengths) === []),
                "{$path}.lengths", 'must be a subset of the country lengths');
            $ranges[$prefix] = [
                'prefix' => $prefix, 'type' => $p['type'], 'operator' => $op, 'confidence' => $p['confidence'],
                'sources' => array_values($sources), 'lengths' => $rangeLengths,
            ];
            $longest = max($longest, strlen($prefix));
        }

        return new self($country, $d['version'], $callingCode, $lengths, $trunk, $international,
            $groups, $legacy, array_values($shortCodes), $operators, $ranges, $longest);
    }

    /**
     * La plage du plus long préfixe qui commence le numéro national.
     *
     * @return array{prefix: string, type: string, operator: ?string, confidence: string, sources: list<string>, lengths: ?list<int>}|null
     */
    public function rangeFor(string $national): ?array
    {
        for ($n = min($this->longestPrefix, strlen($national)); $n > 0; $n--) {
            $range = $this->ranges[substr($national, 0, $n)] ?? null;
            if ($range !== null) {
                return $range;
            }
        }

        return null;
    }

    public function allows(int $length): bool
    {
        return in_array($length, $this->lengths, true);
    }

    public function isShortCode(string $digits): bool
    {
        foreach ($this->shortCodes as $pattern) {
            if (strlen($pattern) === strlen($digits)
                && preg_match('/^'.strtr($pattern, ['X' => '\d', 'Y' => '\d', 'Z' => '\d']).'$/', $digits) === 1) {
                return true;
            }
        }

        return false;
    }

    /** La forme moderne d'un ancien format, ou null. Une suggestion, jamais une correction. */
    public function legacySuggestion(string $digits): ?string
    {
        foreach ($this->legacy as $rule) {
            if ($rule['length'] !== strlen($digits)) {
                continue;
            }
            foreach ($rule['prepend'] as $add) {
                if ($add['starts_with'] === [] || self::any($add['starts_with'], static fn (string $s): bool => str_starts_with($digits, $s))) {
                    return $add['add'].$digits;
                }
            }
        }

        return null;
    }

    public function e164(string $national): string
    {
        return '+'.$this->callingCode.$national;
    }

    /** « +990 70 00 00 00 » : l'indicatif, puis les groupes de la longueur, sinon d'un bloc. */
    public function display(string $national): string
    {
        $parts = [];
        $start = 0;
        foreach ($this->displayGroups[strlen($national)] ?? [strlen($national)] as $size) {
            $parts[] = substr($national, $start, $size);
            $start += $size;
        }

        return '+'.$this->callingCode.' '.implode(' ', $parts);
    }

    /** @param  array<mixed>  $values */
    private static function all(array $values, callable $test): bool
    {
        foreach ($values as $value) {
            if (! $test($value)) {
                return false;
            }
        }

        return true;
    }

    /** @param  array<mixed>  $values */
    private static function any(array $values, callable $test): bool
    {
        foreach ($values as $value) {
            if ($test($value)) {
                return true;
            }
        }

        return false;
    }

    private static function digits(mixed $value): bool
    {
        return is_string($value) && preg_match('/^\d+$/', $value) === 1;
    }

    private static function positiveInts(mixed $value): bool
    {
        return is_array($value) && $value !== [] && array_is_list($value)
            && self::all($value, static fn ($v): bool => is_int($v) && $v > 0);
    }
}
