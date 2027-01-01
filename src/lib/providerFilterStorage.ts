/**
 * The providers a visitor turned off in the map's filters, as the browser keeps them. The ones turned off, not
 * those on, as the Android app keeps them: a provider the map adds later is on for everyone until they turn it off,
 * but for a visitor with exactly one on (PROVIDER_ONLY_STORAGE_KEY).
 */
export const PROVIDERS_OFF_STORAGE_KEY = 'scooters-providers-off';

/**
 * The one provider on, while exactly one of the map's is, and nothing otherwise: a visitor who turned every other
 * provider off has said what they want, and the providers the map adds later stay off for them, as in the iPhone and
 * Android apps. Read ahead of the list of those off.
 */
export const PROVIDER_ONLY_STORAGE_KEY = 'scooters-provider-only';

/**
 * Until 4 November 2026 the map kept the providers that were on, and wrote them on every visit, filters touched or
 * not: a visitor's list was every provider of their first visit, and those added after it stayed off. Since 11
 * October 2026 the map has gone from 8 providers to 40, and none has left it.
 */
export const LEGACY_PROVIDERS_STORAGE_KEY = 'scooters-providers';

/**
 * Written with every save since 14 November 2026. A list of those off kept without it was written against the 40
 * providers below, and if it leaves exactly one of them on and no one-provider key was kept with it, that one is the
 * only provider on: the visitor kept one app before the map kept that choice (d0bd77ea, 10 November 2026) and has not
 * come back since. Only once: after that save, a list leaving one of the 40 on is a choice made beside a provider
 * added later.
 */
export const PROVIDERS_OFF_CHECKED_STORAGE_KEY = 'scooters-providers-off-v2';

/** The map's 40 providers from before 10 November 2026 to 14 November 2026, the most a list without the flag can name. */
export const PROVIDERS_OF_NOVEMBER_2026: readonly string[] = [
  'alpaca', 'beam', 'beryl', 'binbin', 'bird', 'bolt', 'bolt_hopp', 'dart', 'deer', 'dott', 'elerent', 'flamingo', 'gcoo',
  'hopp', 'hoppy', 'jet', 'jolt', 'kickgoing', 'lime', 'luup', 'lyft', 'move', 'naolib', 'pony', 'publibike', 'qick',
  'ride_mobility', 'ridemovi', 'ryde', 'saham', 'spin', 'swing', 'veo', 'voi', 'whoosh', 'xingxing', 'yoio', 'zelectra',
  'zeus', 'zippy',
];

/** The map's providers until 11 October 2026, the only ones a visitor could have turned off on purpose since the first. */
const PROVIDERS_BEFORE_11_OCTOBER_2026: readonly string[] = ['bird', 'bolt', 'dott', 'hopp', 'lime', 'pony', 'publibike', 'voi'];

// Providers introduced together, in catalog history order.
const additions = [
  ['zeus'],
  ['beryl', 'ryde', 'hoppy'],
  ['ride_mobility'],
  ['yoio'],
  ['naolib'],
  ['elerent'],
  ['zelectra'],
  ['spin', 'veo', 'lyft', 'bolt_hopp'],
  ['saham'],
  ['flamingo', 'jolt'],
  ['qick'],
  ['luup'],
  ['jet'],
  ['whoosh'],
  ['move', 'zippy'],
  ['binbin'],
  ['beam'],
  ['gcoo', 'kickgoing', 'xingxing', 'swing'],
  ['alpaca'],
  ['deer'],
  ['dart'],
  ['ridemovi'],
];

const stringList = (raw: string | null): string[] | null => {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) && value.every(item => typeof item === 'string') ? value : null;
  } catch {
    return null;
  }
};

/**
 * The providers kept off, among those the map has; null where none were kept. Every one but the one kept on, where
 * that is one the map has, or the one of the 40 a list kept before the flag left on. A legacy list proves the catalog
 * included every provider introduced through the newest one it names.
 */
export function savedProvidersOff(read: (key: string) => string | null, providers: readonly string[]): Set<string> | null {
  const only = read(PROVIDER_ONLY_STORAGE_KEY);
  if (only !== null && providers.includes(only)) return new Set(providers.filter(provider => provider !== only));
  const off = stringList(read(PROVIDERS_OFF_STORAGE_KEY));
  if (off) {
    if (read(PROVIDERS_OFF_CHECKED_STORAGE_KEY) === null) {
      const on = PROVIDERS_OF_NOVEMBER_2026.filter(provider => !off.includes(provider));
      if (on.length === 1 && providers.includes(on[0])) return new Set(providers.filter(provider => provider !== on[0]));
    }
    return new Set(off.filter(provider => providers.includes(provider)));
  }
  const on = stringList(read(LEGACY_PROVIDERS_STORAGE_KEY));
  if (!on || !on.every(provider => providers.includes(provider))) return null;
  let known = [...PROVIDERS_BEFORE_11_OCTOBER_2026];
  for (let i = additions.length - 1; i >= 0; i--) {
    if (additions[i].some(provider => on.includes(provider))) {
      known = known.concat(additions.slice(0, i + 1).flat());
      break;
    }
  }
  return new Set(known.filter(provider => providers.includes(provider) && !on.includes(provider)));
}

/** What to keep: the providers not shown, sorted. */
export const providersOffToSave = (providers: readonly string[], shown: ReadonlySet<string>): string =>
  JSON.stringify(providers.filter(provider => !shown.has(provider)).sort());

/** The one provider to keep as the only one on: of all the map's, not only those of the area shown; null for any other number. */
export function providerOnlyToSave(providers: readonly string[], shown: ReadonlySet<string>): string | null {
  const on = providers.filter(provider => shown.has(provider));
  return on.length === 1 ? on[0] : null;
}

/**
 * The providers whose bikes a visitor turned off, apart from their scooters (Desk [552], design A, 5 December 2026):
 * the Filters sheet's Bikes list, and its Bikes group with Both chosen. A provider the map adds later has its bikes
 * on, but for a visitor with exactly one's on (BIKE_PROVIDER_ONLY_STORAGE_KEY).
 */
export const BIKE_PROVIDERS_OFF_STORAGE_KEY = 'scooters-bike-providers-off';

/**
 * The one provider whose bikes are on, while exactly one's are, and nothing otherwise: PROVIDER_ONLY_STORAGE_KEY's
 * rule, for the bikes, since January 2027; the apps have it from the version after 1.5.20 (`only-bike-provider`). Read
 * ahead of the list of those off.
 */
export const BIKE_PROVIDER_ONLY_STORAGE_KEY = 'scooters-bike-provider-only';

/**
 * Written with every save since the bikes have the rule above. A list kept without it is read once for the choice it
 * was kept with (`providersOffByKind`): until then the bikes of every provider the map added came on beside the one a
 * visitor had alone, and a tap on that one's chip left the new ones.
 */
export const BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY = 'scooters-bike-providers-off-v2';

/**
 * The map's providers on 5 December 2026, when the bikes' list began, then those added since, together, in order, until
 * the rule above: they tell the day a list was made. Frozen: this page makes no list without the rule since. The apps'
 * copy goes on with each release, as their versions before the rule do until a rider updates.
 */
export const PROVIDERS_SINCE_5_DECEMBER_2026: readonly (readonly string[])[] = [
  [
    'alpaca', 'ba_ecobici', 'beam', 'beryl', 'bicimad', 'bicing', 'bike_itau', 'bike_share_toronto', 'bikemi', 'binbin',
    'bird', 'bixi', 'bluebike', 'bolt', 'bolt_hopp', 'callabike', 'dart', 'deer', 'docomo', 'donkey', 'dott', 'ecobici',
    'elerent', 'flamingo', 'gcoo', 'hellocycling', 'hopp', 'hoppy', 'indego', 'jet', 'jolt', 'kickgoing', 'lime',
    'luup', 'lyft', 'mevo', 'mibici', 'mobi', 'molbubi', 'move', 'naolib', 'nextbike', 'ovfiets', 'pony', 'publibike',
    'qick', 'ride_mobility', 'ridemovi', 'ryde', 'saham', 'santander_cycles', 'sevici', 'spin', 'swabi', 'swing',
    'tembici', 'valenbisi', 'velib', 'velo_antwerpen', 'velotoulouse', 'velov', 'veo', 'villo', 'vlille', 'voi',
    'whoosh', 'xingxing', 'yoio', 'zelectra', 'zeus', 'zippy',
  ],
  ['felyx', 'cooltra', 'check', 'dublinbikes', 'veloh', 'lovelo', 'verona_bike', 'oslo_bysykkel'],
  ['metro_bike_share'],
  ['tugo', 'lundahoj', 'bublr', 'careem_bike', 'hsl_city_bikes', 'malmo_by_bike', 'le_velo_tbm'],
  ['moin'],
  ['stadtrad_hamburg'],
  ['carvelo', 'pick_e_bike', 'bleeper', 'moby', 'bcycle'],
  ['lastenvelo', 'esel', 'whitebikes', 'trondheim_bysykkel', 'cyclocity_vilnius'],
  ['levelo', 'bizi', 'aar_bike', 'bilbaobizi', 'kolumbus'],
  ['bicikelj', 'biki', 'avelo', 'mibicitubici', 'vilvolt', 'velivert'],
  ['c_velo', 'bicicoruna', 'dbizi', 'tanlib', 'velonecy', 'velo_star'],
  ['sobi_hamilton', 'mbajk', 'pogoh', 'monabike'],
  ['neuron'],
  ['long_beach_bike_share'],
];

/**
 * The providers on once a list of those off was made, before the map's later ones came on by themselves. Its day is the
 * one that asks for the fewest ticks by hand: all but those on then turned off at once, the later ones none. So a later
 * one turned off by itself doesn't make the list newer, nor one turned on again beside the first make it older.
 */
function onWhenMade(off: readonly string[], providers: readonly string[]): string[] {
  const dated = PROVIDERS_SINCE_5_DECEMBER_2026.flat();
  const days = [...PROVIDERS_SINCE_5_DECEMBER_2026, providers.filter(provider => !dated.includes(provider))];
  let on: string[] = [];
  let fewest = Infinity;
  days.forEach((_, day) => {
    const then = days.slice(0, day + 1).flat().filter(provider => providers.includes(provider) && !off.includes(provider));
    const ticks = then.length + days.slice(day + 1).flat().filter(provider => off.includes(provider)).length;
    if (ticks < fewest) [on, fewest] = [then, ticks];
  });
  return on;
}

/** Whether the provider is the only one the list leaves on of those the map had when it came. */
function aloneWhenItCame(provider: string, off: readonly string[], providers: readonly string[]): boolean {
  const day = PROVIDERS_SINCE_5_DECEMBER_2026.findIndex(added => added.includes(provider));
  const then = day < 0 ? providers : PROVIDERS_SINCE_5_DECEMBER_2026.slice(0, day + 1).flat();
  return then.every(other => (other === provider) !== (off.includes(other) || !providers.includes(other)));
}

/** The providers kept off for each type, among those the map has; null where none were kept. */
export interface ProvidersOff {
  scooters: Set<string> | null;
  bikes: Set<string> | null;
}

/**
 * The providers kept off for scooters (savedProvidersOff) and for bikes: of the bikes every one but the one kept on,
 * where that is one the map has, or those of their list. Before the bikes had their own list, one held both types: a
 * visitor without one starts with the providers off for scooters off for bikes too, and the two go their own ways from
 * the first save.
 *
 * A bikes' list kept before the one kept on was is read once for the choice it was made with. One provider on then is
 * alone again, those added since off. None on then is a visitor who tapped their own one off once a new one had joined
 * it: with Both an empty map but for the new ones, so every provider is on again. But where the one on for scooters is
 * also the only one the bikes' list leaves on of those the map had when it came, it was chosen alone for both. Two or
 * more are as they were kept, and so is what was tapped with Bikes alone, which can't be told from a choice. So are two
 * or more on for scooters and bikes alike, however new one is: they were chosen with Both, since a provider that joined
 * one's bikes by itself is off for its scooters.
 */
export function providersOffByKind(read: (key: string) => string | null, providers: readonly string[]): ProvidersOff {
  const scooters = savedProvidersOff(read, providers);
  const off = stringList(read(BIKE_PROVIDERS_OFF_STORAGE_KEY));
  const allBut = (only: string) => ({ scooters, bikes: new Set(providers.filter(provider => provider !== only)) });
  const all = { scooters: new Set<string>(), bikes: new Set<string>() };
  const only = read(BIKE_PROVIDER_ONLY_STORAGE_KEY);
  // One the list says otherwise of was left there by a page from before this rule, still open beside a newer one.
  if (only !== null && providers.includes(only) && !(off && (off.length === 0 || off.includes(only)))) return allBut(only);
  if (!off) return { scooters, bikes: scooters && new Set(scooters) };
  const asKept = { scooters, bikes: new Set(off.filter(provider => providers.includes(provider))) };
  if (read(BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY) !== null) return asKept;
  const scooter = read(PROVIDER_ONLY_STORAGE_KEY);
  const scootersOff = stringList(read(PROVIDERS_OFF_STORAGE_KEY));
  const alike = scooter === null && scootersOff !== null && providers.every(provider => off.includes(provider) === scootersOff.includes(provider));
  const on = onWhenMade(off, providers);
  if (on.length > 1 || (alike && providers.length - asKept.bikes.size > 1)) return asKept;
  if (on.length === 1) return allBut(on[0]);
  if (scooter !== null && providers.includes(scooter)) {
    if (off.includes(scooter)) return asKept;
    return aloneWhenItCame(scooter, off, providers) ? allBut(scooter) : all;
  }
  return scootersOff && onWhenMade(scootersOff, providers).length === 0 ? all : asKept;
}
