import { describe, expect, it } from 'vitest';
import { feedMaxima, updatedAppBikes } from './update-app-bikes.mjs';

const file = { checked: '2026-12-22', with: ['ryde_no_baerum'], without: ['voi_no_oslo'], swissWithout: {} };
const system = (id, more = {}) => ({ id, ...more });

describe('updatedAppBikes', () => {
  it('takes for an app with bikes one that listed some of its own, not a neighbouring town\'s strays', () => {
    const systems = ['voi_se_bikes', 'ryde_no_oslo', 'voi_no_strays', 'dott_de_berlin', 'bird_empty'].map(id => system(id));
    // Ryde's 12 in Oslo beside 4,680 scooters were Bærum's, over the border.
    const next = updatedAppBikes({ ...file, with: [], without: [] }, systems,
      { voi_se_bikes: [40, 900], ryde_no_oslo: [12, 4680], voi_no_strays: [2, 20], dott_de_berlin: [0, 3000], bird_empty: [0, 0] });
    expect(next.with).toEqual(['voi_se_bikes']);
    expect(next.without).toEqual(['dott_de_berlin', 'ryde_no_oslo', 'voi_no_strays']);
  });

  it('keeps an app once seen with bikes while they are away, and moves one that has got some', () => {
    const next = updatedAppBikes(file, [system('ryde_no_baerum'), system('voi_no_oslo')], { ryde_no_baerum: [0, 400], voi_no_oslo: [120, 2000] });
    expect(next).toMatchObject({ with: ['ryde_no_baerum', 'voi_no_oslo'], without: [] });
  });

  it('forgets the feeds gone from the catalogs, and never finds a feed read for scooters alone without bikes', () => {
    const next = updatedAppBikes(file, [system('luup_jp_tokyo', { luupAppCities: ['tokyo'] }), system('lime_no_app_oslo', { limeMapGrid: {} })],
      { luup_jp_tokyo: [0, 5000], lime_no_app_oslo_000: [0, 200] });
    expect(next).toMatchObject({ with: [], without: [] });
  });

  it('adds up a Lime market\'s refresh groups', () => {
    const next = updatedAppBikes(file, [system('lime_fr_app_lille', { limeMapGrid: {} })],
      { lime_fr_app_lille_000: [2, 0], lime_fr_app_lille_001: [2, 50] });
    expect(next.with).toEqual(['lime_fr_app_lille']);
  });
});

it('reads the feeds\' highest figures from Prometheus\'s answers', () => {
  const answer = rows => ({ data: { result: rows.map(([feed, value]) => ({ metric: { feed }, value: [0, String(value)] })) } });
  expect(feedMaxima(answer([['norway:voi_no_oslo', 1]]), answer([['norway:voi_no_oslo', 2300], ['norway:ryde_no_oslo', 9]])))
    .toEqual({ voi_no_oslo: [1, 2300], ryde_no_oslo: [0, 9] });
});
