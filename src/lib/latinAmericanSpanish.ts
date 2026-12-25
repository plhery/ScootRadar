// Spanish as Mexico, the US and the rest of Latin America write it: "scooter"
// where Spain's copy says "patinete" ("Scooter de Lime", "3 scooters cerca").
// Both words are masculine, so the sentence around the word stays as it is.
// The format region picks it (formatLocale.ts); it is not a language of its
// own. The regions are those CLDR gives es-419 as parent; iOS does the same in
// ScooterLanguage.swift.
export const LATIN_AMERICAN_SPANISH_REGIONS: ReadonlySet<string> = new Set([
  '419', 'AR', 'BO', 'BR', 'BZ', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'GT',
  'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'US', 'UY', 'VE',
]);

export const inLatinAmerica = (sentence: string) => sentence.replaceAll('Patinete', 'Scooter').replaceAll('patinete', 'scooter');
