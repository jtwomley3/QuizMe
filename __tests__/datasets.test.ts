import usMapData from '../src/data/usMapPaths.json';
import worldMapData from '../src/data/worldMapPaths.json';
import { US_STATES } from '../src/data/usStates';
import { getCountryContinent, isPlayableCountry } from '../src/data/worldCountries';
import { LANDMARKS } from '../src/data/landmarks';
import {
  TIMELINE_EVENTS,
  generateTimelineRound,
  scoreTimelineOrder,
} from '../src/data/timelineEvents';

describe('Offline Datasets Integrity', () => {
  it('has all 50 US states matched 1:1 with SVG map paths', () => {
    expect(US_STATES).toHaveLength(50);
    expect(usMapData.features).toHaveLength(50);

    const mapIds = new Set(usMapData.features.map((f) => f.id));
    for (const st of US_STATES) {
      expect(mapIds.has(st.fips)).toBe(true);
      expect(st.capital.length).toBeGreaterThan(0);
    }
    for (const f of usMapData.features) {
      expect(f.d.length).toBeGreaterThan(10);
    }
  });

  it('maps every playable country in worldMapPaths.json to a valid continent', () => {
    const playable = worldMapData.features.filter((f) => isPlayableCountry(f.id));
    expect(playable.length).toBeGreaterThanOrEqual(160);
    for (const f of playable) {
      expect(getCountryContinent(f.id)).not.toBeNull();
      expect(f.d.length).toBeGreaterThan(5);
    }
  });

  it('links every Landmark & Natural Wonder to a valid country ID in worldMapPaths.json', () => {
    const worldIds = new Set(worldMapData.features.map((f) => f.id));
    expect(LANDMARKS.length).toBeGreaterThanOrEqual(40);
    for (const lm of LANDMARKS) {
      expect(worldIds.has(lm.countryId)).toBe(true);
    }
  });

  it('generates and scores Timeline Sorter rounds cleanly', () => {
    expect(TIMELINE_EVENTS.length).toBeGreaterThanOrEqual(55);
    for (const tier of ['kids8', 'teens13', 'adults'] as const) {
      const { shuffled, chronological } = generateTimelineRound('mixed', tier);
      const expectedCount = tier === 'kids8' ? 4 : tier === 'teens13' ? 5 : 6;
      expect(shuffled).toHaveLength(expectedCount);
      const perfect = scoreTimelineOrder(chronological);
      expect(perfect.isPerfect).toBe(true);
      expect(perfect.correctPositions).toBe(expectedCount);
    }
  });
});
