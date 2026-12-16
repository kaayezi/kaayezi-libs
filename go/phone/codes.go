package phone

// Reason dit pourquoi un numéro n'est pas valide : un code stable, jamais
// traduit. La chaîne vide tient lieu de null (numéro valide).
// · Why a number is not valid: a stable code, never translated.
type Reason string

// Les codes de Reason.
const (
	ReasonEmptyInput            Reason = "EMPTY_INPUT"
	ReasonInvalidCharacters     Reason = "INVALID_CHARACTERS"
	ReasonCountryRequired       Reason = "COUNTRY_REQUIRED"
	ReasonCountryUnknown        Reason = "COUNTRY_UNKNOWN"
	ReasonUnexpectedLeadingZero Reason = "UNEXPECTED_LEADING_ZERO"
	ReasonShortCode             Reason = "SHORT_CODE"
	ReasonLegacyFormat          Reason = "LEGACY_FORMAT"
	ReasonNumberTooShort        Reason = "NUMBER_TOO_SHORT"
	ReasonNumberTooLong         Reason = "NUMBER_TOO_LONG"
	ReasonInvalidLength         Reason = "INVALID_LENGTH"
	ReasonRangeUnknown          Reason = "RANGE_UNKNOWN"
	ReasonRangeUnassigned       Reason = "RANGE_UNASSIGNED"
)

// Warning est une remarque sur un numéro. · A remark on a number.
type Warning string

// Les codes de Warning.
const (
	WarningCountryFromCallingCode     Warning = "COUNTRY_FROM_CALLING_CODE"
	WarningTrunkPrefixInInternational Warning = "TRUNK_PREFIX_IN_INTERNATIONAL"
	WarningRangeNotInRegulatorPlan    Warning = "RANGE_NOT_IN_REGULATOR_PLAN"
	WarningSourcesDisagree            Warning = "SOURCES_DISAGREE"
	WarningOperatorTroubled           Warning = "OPERATOR_TROUBLED"
	WarningOperatorClosed             Warning = "OPERATOR_CLOSED"
	WarningOperatorAbsorbed           Warning = "OPERATOR_ABSORBED"
)

// NumberType est le type du numéro (clé `type`). · The number type.
type NumberType string

// Les codes de NumberType.
const (
	TypeMobile    NumberType = "mobile"
	TypeFixedLine NumberType = "fixed_line"
	TypeSpecial   NumberType = "special"
	TypeShortCode NumberType = "short_code"
)

// Confidence dit ce que vaut l'attribution d'une plage. · How far a range is confirmed.
type Confidence string

// Les codes de Confidence.
const (
	// ConfidenceAssigned : le régulateur l'attribue, et une preuve du réseau, de l'opérateur ou du terrain le confirme.
	ConfidenceAssigned Confidence = "assigned"
	// ConfidenceObserved : vue en service (réseau ou terrain), le régulateur ne dit rien.
	ConfidenceObserved Confidence = "observed"
	// ConfidenceRegulatorOnly : seul le plan du régulateur en parle.
	ConfidenceRegulatorOnly Confidence = "regulator_only"
	// ConfidenceContested : deux preuves valides se contredisent.
	ConfidenceContested Confidence = "contested"
	// ConfidenceUnassigned : aucun usage connu, le régulateur la dit disponible.
	ConfidenceUnassigned Confidence = "unassigned"
)

// Source est une espèce de preuve. · A kind of evidence.
type Source string

// Les codes de Source.
const (
	SourceNetwork        Source = "network"
	SourceOperator       Source = "operator"
	SourceRegulator      Source = "regulator"
	SourceField          Source = "field"
	SourcePublicDatabase Source = "public_database"
	SourceUserReport     Source = "user_report"
)

// OperatorState est l'état d'un opérateur. · An operator's state.
type OperatorState string

// Les codes de OperatorState.
const (
	StateActive   OperatorState = "active"
	StateTroubled OperatorState = "troubled"
	StateClosed   OperatorState = "closed"
	StateAbsorbed OperatorState = "absorbed"
)

// Basis dit d'où vient une déduction. · What a deduction rests on.
type Basis string

// BasisPrefix : le préfixe du numéro, la seule base hors ligne.
const BasisPrefix Basis = "prefix"

var (
	rangeTypes     = map[string]NumberType{"mobile": TypeMobile, "fixed_line": TypeFixedLine, "special": TypeSpecial}
	confidences    = map[string]Confidence{"assigned": ConfidenceAssigned, "observed": ConfidenceObserved, "regulator_only": ConfidenceRegulatorOnly, "contested": ConfidenceContested, "unassigned": ConfidenceUnassigned}
	sources        = map[string]Source{"network": SourceNetwork, "operator": SourceOperator, "regulator": SourceRegulator, "field": SourceField, "public_database": SourcePublicDatabase, "user_report": SourceUserReport}
	operatorStates = map[string]OperatorState{"active": StateActive, "troubled": StateTroubled, "closed": StateClosed, "absorbed": StateAbsorbed}
	stateWarnings  = map[OperatorState]Warning{StateTroubled: WarningOperatorTroubled, StateClosed: WarningOperatorClosed, StateAbsorbed: WarningOperatorAbsorbed}
)
