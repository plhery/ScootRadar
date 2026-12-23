import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The iPhone says "scooter" for "patinete" in Latin America (ScooterLanguage.written), in the texts read through its
// own String(localized:). SwiftUI's Text("…"), Button("…") and the like read the file themselves, so a sentence with
// "patinete" given to them would keep the word, as the range's line in the Filters did until 1.5.16.

const root = new URL('../../ios/ScootRadar/', import.meta.url);
const spanish = new Map(
  [...readFileSync(new URL('es.lproj/Localizable.strings', root), 'utf8').matchAll(/^"((?:[^"\\]|\\.)*)" = "((?:[^"\\]|\\.)*)";/gm)]
    .map(([, key, value]) => [key, value])
);
const sources = (readdirSync(root, { recursive: true }) as string[]).filter(name => name.endsWith('.swift'));

/** The sentences with "patinete" read by a call that starts like this. */
function said(call: RegExp) {
  const found: string[] = [];
  for (const name of sources) {
    for (const [, key] of readFileSync(new URL(name, root), 'utf8').matchAll(call)) {
      if (/patinete/i.test(spanish.get(key) ?? '')) found.push(`${name}: ${spanish.get(key)}`);
    }
  }
  return found;
}

describe('"patinete" in the iPhone app, which Latin America reads as "scooter"', () => {
  it('control: the sentences read through String(localized:), whose word is replaced', () => {
    expect(spanish.size).toBeGreaterThan(300);
    expect(said(/String\(localized: "((?:[^"\\]|\\.)*)"/g).length).toBeGreaterThan(20);
  });

  it('no sentence with "patinete" is given to SwiftUI as it stands', () => {
    expect(said(/\b(?:Text|Button|Label|Toggle|Section|accessibilityLabel|accessibilityHint|accessibilityValue|navigationTitle)\("((?:[^"\\]|\\.)*)"/g)).toEqual([]);
  });
});
