import { AgeTier } from '../types';

export type Continent =
  | 'North America'
  | 'South America'
  | 'Europe'
  | 'Africa'
  | 'Asia'
  | 'Oceania';

export const CONTINENTS: Continent[] = [
  'North America',
  'South America',
  'Europe',
  'Africa',
  'Asia',
  'Oceania',
];

export const CONTINENT_VIEWBOX: Record<Continent | 'World', [number, number, number, number]> = {
  World: [0, 0, 1000, 520],
  'North America': [45, 25, 360, 270],
  'South America': [215, 235, 210, 265],
  Europe: [415, 40, 240, 175],
  Africa: [415, 165, 225, 255],
  Asia: [555, 45, 375, 285],
  Oceania: [730, 260, 255, 210],
};

export interface WorldCountryMeta {
  id: string;
  name: string;
  continent: Continent;
  minTier: AgeTier;
}

const CONTINENT_BY_ID: Record<string, Continent> = {
  // North America
  '044': 'North America', '084': 'North America', '124': 'North America',
  '188': 'North America', '192': 'North America', '214': 'North America',
  '222': 'North America', '304': 'North America', '320': 'North America',
  '332': 'North America', '340': 'North America', '388': 'North America',
  '484': 'North America', '558': 'North America', '591': 'North America',
  '630': 'North America', '780': 'North America', '840': 'North America',

  // South America
  '032': 'South America', '068': 'South America', '076': 'South America',
  '152': 'South America', '170': 'South America', '218': 'South America',
  '238': 'South America', '328': 'South America', '600': 'South America',
  '604': 'South America', '740': 'South America', '858': 'South America',
  '862': 'South America',

  // Europe
  '008': 'Europe', '040': 'Europe', '112': 'Europe', '056': 'Europe',
  '070': 'Europe', '100': 'Europe', '191': 'Europe', '196': 'Europe',
  '203': 'Europe', '208': 'Europe', '233': 'Europe', '246': 'Europe',
  '250': 'Europe', '276': 'Europe', '300': 'Europe', '348': 'Europe',
  '352': 'Europe', '372': 'Europe', '380': 'Europe', '428': 'Europe',
  '440': 'Europe', '442': 'Europe', '807': 'Europe', '498': 'Europe',
  '499': 'Europe', '528': 'Europe', '578': 'Europe', '616': 'Europe',
  '620': 'Europe', '642': 'Europe', '643': 'Europe', '688': 'Europe',
  '703': 'Europe', '705': 'Europe', '724': 'Europe', '752': 'Europe',
  '756': 'Europe', '804': 'Europe', '826': 'Europe',

  // Africa
  '012': 'Africa', '024': 'Africa', '204': 'Africa', '072': 'Africa',
  '854': 'Africa', '108': 'Africa', '120': 'Africa', '140': 'Africa',
  '148': 'Africa', '178': 'Africa', '384': 'Africa', '180': 'Africa',
  '262': 'Africa', '818': 'Africa', '226': 'Africa', '232': 'Africa',
  '748': 'Africa', '231': 'Africa', '266': 'Africa', '270': 'Africa',
  '288': 'Africa', '324': 'Africa', '624': 'Africa', '404': 'Africa',
  '426': 'Africa', '430': 'Africa', '434': 'Africa', '450': 'Africa',
  '454': 'Africa', '466': 'Africa', '478': 'Africa', '504': 'Africa',
  '508': 'Africa', '516': 'Africa', '562': 'Africa', '566': 'Africa',
  '646': 'Africa', '728': 'Africa', '686': 'Africa', '694': 'Africa',
  '706': 'Africa', '710': 'Africa', '729': 'Africa', '834': 'Africa',
  '768': 'Africa', '788': 'Africa', '800': 'Africa', '732': 'Africa',
  '894': 'Africa', '716': 'Africa',

  // Asia
  '004': 'Asia', '051': 'Asia', '031': 'Asia', '050': 'Asia',
  '064': 'Asia', '096': 'Asia', '116': 'Asia', '156': 'Asia',
  '268': 'Asia', '356': 'Asia', '360': 'Asia', '364': 'Asia',
  '368': 'Asia', '376': 'Asia', '392': 'Asia', '400': 'Asia',
  '398': 'Asia', '414': 'Asia', '417': 'Asia', '418': 'Asia',
  '422': 'Asia', '458': 'Asia', '496': 'Asia', '104': 'Asia',
  '524': 'Asia', '408': 'Asia', '512': 'Asia', '586': 'Asia',
  '275': 'Asia', '608': 'Asia', '634': 'Asia', '682': 'Asia',
  '410': 'Asia', '144': 'Asia', '760': 'Asia', '158': 'Asia',
  '762': 'Asia', '764': 'Asia', '626': 'Asia', '792': 'Asia',
  '795': 'Asia', '784': 'Asia', '860': 'Asia', '704': 'Asia',
  '887': 'Asia',

  // Oceania
  '036': 'Oceania', '242': 'Oceania', '540': 'Oceania', '554': 'Oceania',
  '598': 'Oceania', '090': 'Oceania', '548': 'Oceania',
};

const FRIENDLY_NAMES: Record<string, string> = {
  '840': 'United States',
  '070': 'Bosnia & Herzegovina',
  '140': 'Central African Republic',
  '180': 'DR Congo',
  '214': 'Dominican Republic',
  '226': 'Equatorial Guinea',
  '728': 'South Sudan',
  '807': 'North Macedonia',
  '238': 'Falkland Islands',
  '090': 'Solomon Islands',
  '732': 'Western Sahara',
  '784': 'United Arab Emirates',
};

// Kids (8+): ~48 major, widely recognized countries
const KIDS_8_IDS = new Set([
  '840', '124', '484', '192', '304', // North America
  '076', '032', '152', '604', '170', '862', // South America
  '826', '250', '276', '380', '724', '620', '372', '300', '616', '752', '578', '246', '352', '756', '528', '804', '643', // Europe
  '818', '710', '404', '566', '504', '231', '450', '012', '834', // Africa
  '156', '356', '392', '410', '360', '764', '704', '608', '682', '792', '364', '586', '398', // Asia
  '036', '554', '598', '242', // Oceania
]);

// Teens (13+): adds ~65 more key regional countries
const TEENS_13_IDS = new Set([
  ...KIDS_8_IDS,
  '044', '188', '214', '320', '332', '340', '388', '558', '591', '222', // NA
  '068', '218', '600', '858', '328', '740', // SA
  '040', '056', '100', '191', '203', '208', '348', '642', '688', '703', '112', '233', '428', '440', '705', // Europe
  '024', '072', '120', '180', '288', '434', '508', '516', '686', '706', '729', '788', '800', '894', '716', '384', '466', // Africa
  '004', '050', '116', '368', '376', '400', '414', '418', '422', '458', '496', '104', '524', '408', '512', '634', '144', '760', '158', '784', '860', '887', // Asia
  '090', '548', // Oceania
]);

// Exclude uninhabited remote territory from quiz prompts
const EXCLUDED_FROM_QUIZ = new Set(['260', '630', '238', '540', '732']);

export function getCountryContinent(id: string): Continent | null {
  return CONTINENT_BY_ID[id] ?? null;
}

export function getCountryDisplayName(id: string, rawName: string): string {
  return FRIENDLY_NAMES[id] ?? rawName;
}

export function getCountryMinTier(id: string): AgeTier {
  if (KIDS_8_IDS.has(id)) return 'kids8';
  if (TEENS_13_IDS.has(id)) return 'teens13';
  return 'adults';
}

export function isPlayableCountry(id: string): boolean {
  return !EXCLUDED_FROM_QUIZ.has(id) && Boolean(CONTINENT_BY_ID[id]);
}

const TIER_RANK: Record<AgeTier, number> = { kids8: 1, teens13: 2, adults: 3 };

export function matchesTier(minTier: AgeTier, selectedTier: AgeTier): boolean {
  return TIER_RANK[minTier] <= TIER_RANK[selectedTier];
}
