/**
 * Un contrôle de JSON Schema réduit au sous-ensemble qu'emploient les
 * schémas de sortie du serveur (type, enum, const, properties, required,
 * items). Assez pour vérifier que `structuredContent` respecte
 * `outputSchema`, comme la spécification l'exige, sans dépendance.
 */

const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);

/** Les écarts entre une valeur et un schéma, chemin par chemin ; vide si elle s'y conforme. */
export function check(schema, value, path = "$") {
  const problems = [];
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual = typeOf(value);
    if (!types.includes(actual) && !(actual === "integer" && types.includes("number"))) {
      return [`${path}: ${actual} instead of ${types.join(" or ")}`];
    }
  }
  if (schema.const !== undefined && value !== schema.const) problems.push(`${path}: not the constant`);
  if (schema.enum !== undefined && !schema.enum.includes(value)) problems.push(`${path}: not in the enumeration`);
  if (typeOf(value) === "object") {
    for (const key of schema.required ?? []) if (!(key in value)) problems.push(`${path}.${key}: missing`);
    for (const [key, sub] of Object.entries(schema.properties ?? {})) {
      if (key in value) problems.push(...check(sub, value[key], `${path}.${key}`));
    }
  }
  if (typeOf(value) === "array" && schema.items) {
    value.forEach((item, i) => problems.push(...check(schema.items, item, `${path}[${i}]`)));
  }
  return problems;
}
