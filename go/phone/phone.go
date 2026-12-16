// Package phone valide, normalise et classe un numéro de téléphone hors
// ligne : type, opérateur, rail Mobile Money, confiance de la plage.
// · Package phone validates, normalizes and classifies a phone number
// offline: type, operator, Mobile Money rail, range confidence.
//
// Une saisie et des versions publiées du référentiel entrent, la réponse de
// `POST /v1/numbers/lookup` sort, avec les mêmes clés dans le même ordre
// (Result.MarshalJSON). Son comportement est celui que fixent les jeux de
// conformité du dépôt (conformite/) : tout écart avec eux est un bogue.
//
// Aucun pays dans ce code : tout vient des exports chargés. Aucune
// entrée-sortie pendant une recherche, aucun journal : le numéro ne fait que
// passer. Bibliothèque standard seulement.
package phone

import (
	"bytes"
	"embed"
	"encoding/json"
	"fmt"
	"os"
	"path"
	"sort"
	"strconv"
	"strings"
	"sync"
	"unicode"
)

// Range est la plage qui a répondu. · The range that answered.
type Range struct {
	Prefix     string     `json:"prefix"`
	Confidence Confidence `json:"confidence"`
	Sources    []Source   `json:"sources"`
}

// Operator est l'opérateur déduit du préfixe. Basis vaut toujours
// BasisPrefix hors ligne : un numéro porté garde ici son opérateur d'origine.
type Operator struct {
	Code  string        `json:"code"`
	Name  string        `json:"name"`
	State OperatorState `json:"state"`
	Basis Basis         `json:"basis"`
}

// MobileMoney est le rail Mobile Money déduit du préfixe.
type MobileMoney struct {
	Rail  string `json:"rail"`
	Basis Basis  `json:"basis"`
}

// Result est la réponse, aux clés de `POST /v1/numbers/lookup`.
//
// Une chaîne vide tient lieu de null : aucune de ces valeurs ne peut être
// vide quand elle est connue. National seul est un pointeur, car un numéro
// national vide est une vraie réponse (un indicatif sans rien derrière).
// Ported vaut toujours nil hors ligne : « on ne sait pas », jamais « non
// porté ». MarshalJSON écrit toutes les clés, dans l'ordre de l'API, null
// quand on ne sait pas.
type Result struct {
	Input              string
	Valid              bool
	Reason             Reason
	Country            string
	Flag               string
	E164               string
	National           *string
	Display            string
	Type               NumberType
	Range              *Range
	Operator           *Operator
	MobileMoney        *MobileMoney
	Ported             *bool
	Suggestion         string
	Warnings           []Warning
	ReferentialVersion string
}

func orNull(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// MarshalJSON écrit la réponse de l'API : toutes les clés, dans cet ordre.
func (r Result) MarshalJSON() ([]byte, error) {
	warnings := r.Warnings
	if warnings == nil {
		warnings = []Warning{}
	}
	return json.Marshal(struct {
		Input              string       `json:"input"`
		Valid              bool         `json:"valid"`
		Reason             *string      `json:"reason"`
		Country            *string      `json:"country"`
		Flag               *string      `json:"flag"`
		E164               *string      `json:"e164"`
		National           *string      `json:"national"`
		Display            *string      `json:"display"`
		Type               *string      `json:"type"`
		Range              *Range       `json:"range"`
		Operator           *Operator    `json:"operator"`
		MobileMoney        *MobileMoney `json:"mobile_money"`
		Ported             *bool        `json:"ported"`
		Suggestion         *string      `json:"suggestion"`
		Warnings           []Warning    `json:"warnings"`
		ReferentialVersion *string      `json:"referential_version"`
	}{
		r.Input, r.Valid, orNull(string(r.Reason)), orNull(r.Country), orNull(r.Flag), orNull(r.E164), r.National,
		orNull(r.Display), orNull(string(r.Type)), r.Range, r.Operator, r.MobileMoney, r.Ported, orNull(r.Suggestion),
		warnings, orNull(r.ReferentialVersion),
	})
}

// InvalidExportError : un export qui ne respecte pas le format 1, rien n'est chargé.
type InvalidExportError struct{ message string }

func (e *InvalidExportError) Error() string { return e.message }

func invalid(format string, args ...any) error {
	return &InvalidExportError{fmt.Sprintf(format, args...)}
}

// EmbeddedVersion est une version embarquée dans le paquet. Origin vaut
// "publication", ou "seed" : la graine compilée, embarquée en préversion
// (0.x) seulement.
type EmbeddedVersion struct {
	Country     string `json:"country"`
	Version     string `json:"version"`
	SHA256      string `json:"sha256"`
	PublishedAt string `json:"published_at"`
	Origin      string `json:"origin"`
}

// Les caractères que retire trim() de PHP, ni plus ni moins.
const trimmed = " \t\n\r\x00\x0b"

func isDigits(s string) bool {
	if s == "" {
		return false
	}
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func isISO2(s string) bool {
	return len(s) == 2 && s[0] >= 'A' && s[0] <= 'Z' && s[1] >= 'A' && s[1] <= 'Z'
}

// allowed fait comme /^\+?[\d\s\-.()\/]+$/u en PHP (PCRE en mode Unicode) :
// \d vaut tout chiffre décimal Unicode ; \s les blancs ASCII, tout
// séparateur, et U+0085 et U+180E, que PCRE compte aussi.
func allowed(raw string) bool {
	body := strings.TrimPrefix(raw, "+")
	if body == "" {
		return false
	}
	for _, c := range body {
		if strings.ContainsRune("\t\n\v\f\r\u0085᠎-.()/", c) {
			continue
		}
		if !unicode.Is(unicode.Nd, c) && !unicode.Is(unicode.Z, c) {
			return false
		}
	}
	return true
}

// flag calcule le drapeau en émoji : chaque lettre devient son symbole
// indicateur régional (U+1F1E6 pour A).
func flag(iso2 string) string {
	if !isISO2(iso2) {
		return ""
	}
	return string([]rune{rune(0x1F1E6 + int(iso2[0]-'A')), rune(0x1F1E6 + int(iso2[1]-'A'))})
}

// asInt lit un entier JSON : écrit sans partie décimale ni exposant, comme
// le distingue Python (8 est une longueur, 8.0 non).
func asInt(v any) (int, bool) {
	n, ok := v.(json.Number)
	if !ok || strings.ContainsAny(string(n), ".eE") {
		return 0, false
	}
	i, err := strconv.Atoi(string(n))
	return i, err == nil
}

// positiveInts : une liste non vide d'entiers strictement positifs.
func positiveInts(v any) ([]int, bool) {
	items, ok := v.([]any)
	if !ok || len(items) == 0 {
		return nil, false
	}
	out := make([]int, 0, len(items))
	for _, item := range items {
		n, ok := asInt(item)
		if !ok || n <= 0 {
			return nil, false
		}
		out = append(out, n)
	}
	return out, true
}

// falsy : faux au sens de Python (null, false, 0, "", [] et {}).
func falsy(v any) bool {
	switch x := v.(type) {
	case nil:
		return true
	case bool:
		return !x
	case json.Number:
		f, err := x.Float64()
		return err == nil && f == 0
	case string:
		return x == ""
	case []any:
		return len(x) == 0
	case map[string]any:
		return len(x) == 0
	}
	return false
}

// listOrEmpty : `d.get(key) or []` en Python.
func listOrEmpty(v any) ([]any, bool) {
	if falsy(v) {
		return nil, true
	}
	items, ok := v.([]any)
	return items, ok
}

// objectOrEmpty : `d.get(key) or {}` en Python.
func objectOrEmpty(v any) (map[string]any, bool) {
	if falsy(v) {
		return nil, true
	}
	m, ok := v.(map[string]any)
	return m, ok
}

// optionalString : null ou absent, ou une chaîne.
func optionalString(v any) (*string, bool) {
	switch x := v.(type) {
	case nil:
		return nil, true
	case string:
		return &x, true
	}
	return nil, false
}

func sortedKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

type operator struct {
	code       string
	name       string
	state      OperatorState
	absorbedBy *string
	momoRail   *string
}

type numberRange struct {
	prefix     string
	kind       NumberType
	operator   *string
	confidence Confidence
	sources    []Source
	lengths    []int
}

type prepend struct {
	startsWith []string
	add        string
}

type legacyRule struct {
	length  int
	prepend []prepend
}

// countryExport est une version publiée du référentiel d'un pays, lue depuis son export.
type countryExport struct {
	country               string
	version               string
	callingCode           string
	lengths               []int
	trunkPrefix           *string
	internationalPrefixes []string
	displayGroups         map[int][]int
	legacy                []legacyRule
	shortCodes            []string
	operators             map[string]*operator
	ranges                map[string]*numberRange
	longestPrefix         int
}

func contains(list []int, n int) bool {
	for _, x := range list {
		if x == n {
			return true
		}
	}
	return false
}

func parseExport(document any) (*countryExport, error) {
	d, ok := document.(map[string]any)
	if !ok {
		return nil, invalid("Export: the document is not a JSON object.")
	}
	country, ok := d["country"].(string)
	if !ok {
		country = "?"
	}
	fail := func(path, problem string) error { return invalid("Export %s: %s %s.", country, path, problem) }

	if n, ok := asInt(d["format"]); !ok || n != 1 {
		return nil, fail("format", "must be 1")
	}
	if !isISO2(country) {
		return nil, fail("country", "must be a two-letter ISO code")
	}
	version, ok := d["version"].(string)
	if !ok || version == "" {
		return nil, fail("version", "is required")
	}

	r, ok := d["rules"].(map[string]any)
	if !ok {
		return nil, fail("rules", "is required")
	}
	callingCode, ok := r["calling_code"].(string)
	if !ok || len(callingCode) < 1 || len(callingCode) > 3 || !isDigits(callingCode) || callingCode[0] == '0' {
		return nil, fail("rules.calling_code", "must be 1 to 3 digits")
	}
	raw, ok := positiveInts(r["national_lengths"])
	if !ok {
		return nil, fail("rules.national_lengths", "must be a list of positive integers")
	}
	sort.Ints(raw)
	lengths := raw[:0:0]
	for _, n := range raw {
		if len(lengths) == 0 || lengths[len(lengths)-1] != n {
			lengths = append(lengths, n)
		}
	}

	var trunkPrefix *string
	switch t := r["trunk_prefix"].(type) {
	case nil:
	case string:
		if !isDigits(t) {
			return nil, fail("rules.trunk_prefix", "must be null or digits")
		}
		trunkPrefix = &t
	default:
		return nil, fail("rules.trunk_prefix", "must be null or digits")
	}

	items, ok := r["international_prefixes"].([]any)
	if !ok || len(items) == 0 {
		return nil, fail("rules.international_prefixes", "must be a list of digit prefixes")
	}
	international := make([]string, 0, len(items))
	for _, item := range items {
		p, ok := item.(string)
		if !ok || !isDigits(p) {
			return nil, fail("rules.international_prefixes", "must be a list of digit prefixes")
		}
		international = append(international, p)
	}
	// Le plus long d'abord (tri stable) : 010 ne doit pas se lire 0 suivi de 10.
	sort.SliceStable(international, func(i, j int) bool { return len(international[i]) > len(international[j]) })

	groups, ok := objectOrEmpty(r["display_groups"])
	if !ok {
		return nil, fail("rules.display_groups", "must be an object")
	}
	displayGroups := map[int][]int{}
	for _, key := range sortedKeys(groups) {
		split, ok := positiveInts(groups[key])
		size, err := strconv.Atoi(key)
		sum := 0
		for _, n := range split {
			sum += n
		}
		if !ok || !isDigits(key) || err != nil || sum != size {
			return nil, fail("rules.display_groups."+key, "must split exactly this length")
		}
		displayGroups[size] = split
	}

	rules, ok := listOrEmpty(r["legacy"])
	if !ok {
		return nil, fail("rules.legacy", "must be a list")
	}
	legacy := make([]legacyRule, 0, len(rules))
	for i, item := range rules {
		rule, _ := item.(map[string]any)
		length, ok := asInt(rule["length"])
		if !ok || length <= 0 || contains(lengths, length) {
			return nil, fail(fmt.Sprintf("rules.legacy.%d.length", i), "must be a length that is no longer allowed")
		}
		adds, ok := listOrEmpty(rule["prepend"])
		if !ok {
			return nil, fail(fmt.Sprintf("rules.legacy.%d.prepend", i), "is empty")
		}
		var prepends []prepend
		for j, a := range adds {
			add, _ := a.(map[string]any)
			list, listOK := add["starts_with"].([]any)
			digits, addOK := add["add"].(string)
			startsWith := make([]string, 0, len(list))
			for _, s := range list {
				s, ok := s.(string)
				if !ok || !isDigits(s) {
					listOK = false
					break
				}
				startsWith = append(startsWith, s)
			}
			if !listOK || !addOK || !isDigits(digits) {
				return nil, fail(fmt.Sprintf("rules.legacy.%d.prepend.%d", i, j), "must give starts_with (a list) and add (digits)")
			}
			prepends = append(prepends, prepend{startsWith, digits})
		}
		if len(prepends) == 0 {
			return nil, fail(fmt.Sprintf("rules.legacy.%d.prepend", i), "is empty")
		}
		legacy = append(legacy, legacyRule{length, prepends})
	}

	patterns, ok := listOrEmpty(r["short_codes"])
	shortCodes := make([]string, 0, len(patterns))
	for _, p := range patterns {
		pattern, isString := p.(string)
		if !isString || pattern == "" || strings.Trim(pattern, "0123456789XYZ") != "" {
			ok = false
			break
		}
		shortCodes = append(shortCodes, pattern)
	}
	if !ok {
		return nil, fail("rules.short_codes", "must be a list of patterns (digits, X, Y, Z)")
	}

	source, ok := objectOrEmpty(d["operators"])
	if !ok {
		return nil, fail("operators", "must be an object")
	}
	operators := map[string]*operator{}
	for _, code := range sortedKeys(source) {
		o, _ := source[code].(map[string]any)
		name, ok := o["name"].(string)
		if !ok {
			return nil, fail("operators."+code+".name", "is required")
		}
		raw, _ := o["state"].(string)
		state, ok := operatorStates[raw]
		if !ok {
			return nil, fail("operators."+code+".state", "is unknown")
		}
		absorbedBy, ok := optionalString(o["absorbed_by"])
		if !ok {
			return nil, fail("operators."+code+".absorbed_by", "names a missing operator")
		}
		momoRail, ok := optionalString(o["momo_rail"])
		if !ok {
			return nil, fail("operators."+code+".momo_rail", "must be null or a string")
		}
		operators[code] = &operator{code, name, state, absorbedBy, momoRail}
	}
	for _, code := range sortedKeys(source) {
		if target := operators[code].absorbedBy; target != nil && operators[*target] == nil {
			return nil, fail("operators."+code+".absorbed_by", "names a missing operator")
		}
	}

	all, ok := d["ranges"].(map[string]any)
	if !ok || len(all) == 0 {
		return nil, fail("ranges", "is required")
	}
	ranges := map[string]*numberRange{}
	longest := 0
	for _, prefix := range sortedKeys(all) {
		at := "ranges." + prefix
		if !isDigits(prefix) {
			return nil, fail(at, "is not a digit prefix")
		}
		p, _ := all[prefix].(map[string]any)
		raw, _ := p["type"].(string)
		kind, ok := rangeTypes[raw]
		if !ok {
			return nil, fail(at+".type", "is unknown")
		}
		raw, _ = p["confidence"].(string)
		confidence, ok := confidences[raw]
		if !ok {
			return nil, fail(at+".confidence", "is unknown")
		}
		op, ok := optionalString(p["operator"])
		if !ok || (op != nil && operators[*op] == nil) {
			return nil, fail(at+".operator", "names a missing operator")
		}
		kinds, ok := listOrEmpty(p["sources"])
		evidence := make([]Source, 0, len(kinds))
		for _, k := range kinds {
			s, _ := k.(string)
			found, known := sources[s]
			if !known {
				ok = false
				break
			}
			evidence = append(evidence, found)
		}
		if !ok {
			return nil, fail(at+".sources", "contains an unknown kind")
		}
		var rangeLengths []int
		if p["lengths"] != nil {
			rangeLengths, ok = positiveInts(p["lengths"])
			for _, n := range rangeLengths {
				ok = ok && contains(lengths, n)
			}
			if !ok {
				return nil, fail(at+".lengths", "must be a subset of the country lengths")
			}
		}
		ranges[prefix] = &numberRange{prefix, kind, op, confidence, evidence, rangeLengths}
		if len(prefix) > longest {
			longest = len(prefix)
		}
	}

	return &countryExport{
		country: country, version: version, callingCode: callingCode, lengths: lengths, trunkPrefix: trunkPrefix,
		internationalPrefixes: international, displayGroups: displayGroups, legacy: legacy, shortCodes: shortCodes,
		operators: operators, ranges: ranges, longestPrefix: longest,
	}, nil
}

// rangeFor : la plage du plus long préfixe qui commence le numéro national.
func (e *countryExport) rangeFor(national string) *numberRange {
	n := e.longestPrefix
	if len(national) < n {
		n = len(national)
	}
	for ; n > 0; n-- {
		if found := e.ranges[national[:n]]; found != nil {
			return found
		}
	}
	return nil
}

func (e *countryExport) allows(length int) bool { return contains(e.lengths, length) }

func (e *countryExport) isShortCode(digits string) bool {
	for _, pattern := range e.shortCodes {
		if len(pattern) != len(digits) {
			continue
		}
		match := true
		for i := 0; i < len(pattern) && match; i++ {
			if c := pattern[i]; c == 'X' || c == 'Y' || c == 'Z' {
				match = digits[i] >= '0' && digits[i] <= '9'
			} else {
				match = c == digits[i]
			}
		}
		if match {
			return true
		}
	}
	return false
}

// legacySuggestion : la forme moderne d'un ancien format, ou "". Une suggestion, jamais une correction.
func (e *countryExport) legacySuggestion(digits string) string {
	for _, rule := range e.legacy {
		if rule.length != len(digits) {
			continue
		}
		for _, p := range rule.prepend {
			if len(p.startsWith) == 0 {
				return p.add + digits
			}
			for _, s := range p.startsWith {
				if strings.HasPrefix(digits, s) {
					return p.add + digits
				}
			}
		}
	}
	return ""
}

func (e *countryExport) e164(national string) string { return "+" + e.callingCode + national }

// display : « +990 70 00 00 00 », l'indicatif, puis les groupes de la longueur, sinon d'un bloc.
func (e *countryExport) display(national string) string {
	sizes, ok := e.displayGroups[len(national)]
	if !ok {
		sizes = []int{len(national)}
	}
	parts := make([]string, 0, len(sizes))
	start := 0
	for _, size := range sizes {
		end := start + size
		if end > len(national) {
			end = len(national)
		}
		if start > end {
			start = end
		}
		parts = append(parts, national[start:end])
		start += size
	}
	return "+" + e.callingCode + " " + strings.Join(parts, " ")
}

// removable : un début se retire s'il laisse une longueur nationale et que le tout n'en était pas une.
func (e *countryExport) removable(digits string, start *string) bool {
	return start != nil && strings.HasPrefix(digits, *start) && e.allows(len(digits)-len(*start)) && !e.allows(len(digits))
}

type answer struct {
	reason     Reason
	export     *countryExport
	national   *string
	kind       NumberType
	found      *numberRange
	suggestion string
	warnings   []Warning
}

// result donne la forme publique ; Ported reste nil tant que le réseau n'a pas été interrogé.
func (a answer) result(input string) Result {
	valid := a.reason == ""
	e := a.export
	out := Result{Input: input, Valid: valid, Reason: a.reason, National: a.national, Type: a.kind,
		Suggestion: a.suggestion, Warnings: append([]Warning{}, a.warnings...)}
	national := ""
	if a.national != nil {
		national = *a.national
	}
	if e != nil {
		out.Country = e.country
		out.Flag = flag(e.country)
		out.ReferentialVersion = e.version
		if valid {
			out.E164 = e.e164(national)
			out.Display = e.display(national)
		}
	}
	if a.found != nil {
		out.Range = &Range{a.found.prefix, a.found.confidence, append([]Source{}, a.found.sources...)}
		if e != nil && a.found.operator != nil {
			if o := e.operators[*a.found.operator]; o != nil {
				out.Operator = &Operator{o.code, o.name, o.state, BasisPrefix}
				if valid && a.kind == TypeMobile && o.momoRail != nil {
					out.MobileMoney = &MobileMoney{*o.momoRail, BasisPrefix}
				}
			}
		}
	}
	return out
}

// Referential tient des versions publiées du référentiel, une par pays, et
// la recherche dans celles-ci. Il ne change plus une fois construit : il se
// partage entre goroutines sans verrou.
type Referential struct {
	exports       []*countryExport
	byCountry     map[string]*countryExport
	byCallingCode map[string]*countryExport
}

// New charge des exports en texte JSON (format 1), un par pays. Le premier
// export invalide arrête tout (*InvalidExportError) : rien n'est chargé.
func New(documents ...[]byte) (*Referential, error) {
	r := &Referential{byCountry: map[string]*countryExport{}, byCallingCode: map[string]*countryExport{}}
	for _, document := range documents {
		decoder := json.NewDecoder(bytes.NewReader(document))
		decoder.UseNumber()
		var value any
		if err := decoder.Decode(&value); err != nil {
			return nil, invalid("Export: not valid JSON (%v).", err)
		}
		if _, err := decoder.Token(); err == nil {
			return nil, invalid("Export: not valid JSON (extra data).")
		}
		e, err := parseExport(value)
		if err != nil {
			return nil, err
		}
		if r.byCountry[e.country] != nil {
			return nil, invalid("Two exports for %s: one per country.", e.country)
		}
		if other := r.byCallingCode[e.callingCode]; other != nil {
			// Le format 1 ne sait pas départager deux pays d'un même indicatif.
			return nil, invalid("Calling code %s is shared by %s and %s.", e.callingCode, e.country, other.country)
		}
		r.exports = append(r.exports, e)
		r.byCountry[e.country] = e
		r.byCallingCode[e.callingCode] = e
	}
	return r, nil
}

// FromFiles charge un fichier d'export par pays.
func FromFiles(paths ...string) (*Referential, error) {
	documents := make([][]byte, 0, len(paths))
	for _, p := range paths {
		content, err := os.ReadFile(p)
		if err != nil {
			return nil, invalid("Export file unreadable: %s", p)
		}
		documents = append(documents, content)
	}
	return New(documents...)
}

// Countries donne les pays chargés, dans l'ordre de chargement.
func (r *Referential) Countries() []string {
	out := make([]string, 0, len(r.exports))
	for _, e := range r.exports {
		out = append(out, e.country)
	}
	return out
}

// Lookup donne la réponse pour une saisie. country : le pays d'une saisie
// nationale (ISO 3166-1 alpha-2) ; "" quand on ne le sait pas, ce qui suffit
// à une saisie qui commence par +.
func (r *Referential) Lookup(number, country string) Result {
	return r.answer(number, country).result(number)
}

func (r *Referential) answer(number, country string) answer {
	raw := strings.Trim(number, trimmed)
	if raw == "" {
		return answer{reason: ReasonEmptyInput}
	}
	if !allowed(raw) {
		return answer{reason: ReasonInvalidCharacters}
	}
	var b strings.Builder
	for i := 0; i < len(raw); i++ {
		if raw[i] >= '0' && raw[i] <= '9' {
			b.WriteByte(raw[i])
		}
	}
	digits := b.String()
	if digits == "" {
		return answer{reason: ReasonEmptyInput}
	}

	var context *countryExport
	if country != "" {
		context = r.byCountry[asciiUpper(country)]
		if context == nil {
			return answer{reason: ReasonCountryUnknown}
		}
	}

	international := strings.HasPrefix(raw, "+")
	if !international && context != nil {
		for _, prefix := range context.internationalPrefixes {
			if strings.HasPrefix(digits, prefix) {
				international = true
				digits = digits[len(prefix):]
				break
			}
		}
	}

	var warnings []Warning
	var e *countryExport
	if international {
		e = r.byCallingCodeOf(digits)
		if e == nil {
			return answer{reason: ReasonCountryUnknown}
		}
		if context != nil && context != e {
			warnings = append(warnings, WarningCountryFromCallingCode)
		}
		digits = digits[len(e.callingCode):]
		if e.removable(digits, e.trunkPrefix) {
			digits = digits[len(*e.trunkPrefix):]
			warnings = append(warnings, WarningTrunkPrefixInInternational)
		}
	} else if context == nil {
		return answer{reason: ReasonCountryRequired}
	} else {
		e = context
		if e.removable(digits, &e.callingCode) {
			// L'indicatif tapé sans « + » : retiré seulement si le reste a encore une longueur nationale.
			digits = digits[len(e.callingCode):]
		} else if t := e.trunkPrefix; t != nil && strings.HasPrefix(digits, *t) && e.allows(len(digits)-len(*t)) {
			digits = digits[len(*t):]
		} else if e.trunkPrefix == nil && strings.HasPrefix(digits, "0") && e.allows(len(digits)-1) && !e.allows(len(digits)) {
			// Le réflexe d'un autre pays : un 0 devant. On le dit, on ne corrige pas.
			return answer{reason: ReasonUnexpectedLeadingZero, export: e, suggestion: e.e164(digits[1:])}
		}
	}
	return classify(e, digits, warnings)
}

func classify(e *countryExport, national string, warnings []Warning) answer {
	length := len(national)
	fail := func(reason Reason, found *numberRange, suggestion string, kind NumberType) answer {
		return answer{reason, e, &national, kind, found, suggestion, warnings}
	}
	shortest, longest := e.lengths[0], e.lengths[len(e.lengths)-1]

	if length < shortest && e.isShortCode(national) {
		return fail(ReasonShortCode, nil, "", TypeShortCode)
	}
	if suggestion := e.legacySuggestion(national); suggestion != "" {
		return fail(ReasonLegacyFormat, nil, e.e164(suggestion), "")
	}
	if length < shortest {
		return fail(ReasonNumberTooShort, nil, "", "")
	}
	if length > longest {
		return fail(ReasonNumberTooLong, nil, "", "")
	}
	if !e.allows(length) {
		return fail(ReasonInvalidLength, nil, "", "")
	}

	found := e.rangeFor(national)
	if found == nil {
		return fail(ReasonRangeUnknown, nil, "", "")
	}
	if found.lengths != nil && !contains(found.lengths, length) {
		return fail(ReasonInvalidLength, found, "", found.kind)
	}
	if found.confidence == ConfidenceUnassigned {
		return fail(ReasonRangeUnassigned, found, "", found.kind)
	}

	switch found.confidence {
	case ConfidenceObserved:
		warnings = append(warnings, WarningRangeNotInRegulatorPlan)
	case ConfidenceContested:
		warnings = append(warnings, WarningSourcesDisagree)
	}
	state := StateActive
	if found.operator != nil {
		state = e.operators[*found.operator].state
	}
	if w, ok := stateWarnings[state]; ok {
		warnings = append(warnings, w)
	}
	return answer{"", e, &national, found.kind, found, "", warnings}
}

// byCallingCodeOf : le pays dont l'indicatif est le plus long début des chiffres (1 à 3).
func (r *Referential) byCallingCodeOf(digits string) *countryExport {
	for n := 3; n > 0; n-- {
		if n > len(digits) {
			continue
		}
		if e := r.byCallingCode[digits[:n]]; e != nil {
			return e
		}
	}
	return nil
}

func asciiUpper(s string) string {
	b := []byte(s)
	for i, c := range b {
		if c >= 'a' && c <= 'z' {
			b[i] = c - 'a' + 'A'
		}
	}
	return string(b)
}

//go:embed donnees
var donnees embed.FS

var (
	embeddedOnce sync.Once
	embeddedRef  *Referential
)

type manifest struct {
	Exports []struct {
		EmbeddedVersion
		File string `json:"file"`
	} `json:"exports"`
}

func readManifest() manifest {
	var m manifest
	content, err := donnees.ReadFile("donnees/manifest.json")
	if err == nil {
		err = json.Unmarshal(content, &m)
	}
	if err != nil {
		panic("kaayezi phone: the embedded manifest is checked before every release: " + err.Error())
	}
	return m
}

// Embedded donne les versions embarquées dans le paquet, chargées une fois.
func Embedded() *Referential {
	embeddedOnce.Do(func() {
		var documents [][]byte
		for _, entry := range readManifest().Exports {
			content, err := donnees.ReadFile(path.Join("donnees", entry.File))
			if err != nil {
				panic("kaayezi phone: the embedded data is checked before every release: " + err.Error())
			}
			documents = append(documents, content)
		}
		ref, err := New(documents...)
		if err != nil {
			panic("kaayezi phone: the embedded data is checked before every release: " + err.Error())
		}
		embeddedRef = ref
	})
	return embeddedRef
}

// EmbeddedVersions dit ce que le paquet embarque : pays, version, empreinte
// SHA-256 du fichier, date et origine.
func EmbeddedVersions() []EmbeddedVersion {
	entries := readManifest().Exports
	out := make([]EmbeddedVersion, 0, len(entries))
	for _, entry := range entries {
		out = append(out, entry.EmbeddedVersion)
	}
	return out
}

// Lookup cherche dans les versions embarquées.
func Lookup(number, country string) Result {
	return Embedded().Lookup(number, country)
}
