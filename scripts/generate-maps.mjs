import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as topojson from 'topojson-client';
import { geoNaturalEarth1, geoPath } from 'd3-geo';

const require = createRequire(import.meta.url);
const usAtlas = require('us-atlas/states-albers-10m.json');
const worldAtlas = require('world-atlas/countries-110m.json');

function roundPath(d) {
  if (!d) return '';
  return d.replace(/-?\d+\.\d+/g, (match) => {
    const num = parseFloat(match);
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  });
}

function roundNum(n) {
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}

// 1. Generate US States Map (Albers USA 975x610, includes Alaska & Hawaii insets)
const US_FIFTY_FIPS = new Set([
  '01','02','04','05','06','08','09','10','12','13','15','16','17','18','19',
  '20','21','22','23','24','25','26','27','28','29','30','31','32','33','34',
  '35','36','37','38','39','40','41','42','44','45','46','47','48','49','50',
  '51','53','54','55','56',
]);

const usGeo = topojson.feature(usAtlas, usAtlas.objects.states);
const usPathGen = geoPath(); // Already pre-projected in Albers 975x610!

const usFeatures = [];
for (const feature of usGeo.features) {
  const fips = String(feature.id).padStart(2, '0');
  if (!US_FIFTY_FIPS.has(fips)) continue;

  const d = roundPath(usPathGen(feature));
  const [cx, cy] = usPathGen.centroid(feature);
  const [[x0, y0], [x1, y1]] = usPathGen.bounds(feature);
  const area = usPathGen.area(feature);

  usFeatures.push({
    id: fips,
    name: feature.properties.name,
    d,
    cx: roundNum(cx),
    cy: roundNum(cy),
    bbox: [roundNum(x0), roundNum(y0), roundNum(x1), roundNum(y1)],
    area: roundNum(area),
    small: area < 450,
  });
}

usFeatures.sort((a, b) => a.id.localeCompare(b.id));

// 2. Generate World Countries Map (Natural Earth 1, 1000x520)
const worldGeo = topojson.feature(worldAtlas, worldAtlas.objects.countries);
const filteredWorld = {
  type: 'FeatureCollection',
  features: worldGeo.features.filter((f) => String(f.id) !== '010'), // Exclude Antarctica for cleaner framing
};

const projection = geoNaturalEarth1().fitExtent(
  [
    [16, 16],
    [984, 504],
  ],
  filteredWorld,
);
const worldPathGen = geoPath(projection);

const worldFeatures = [];
for (const feature of filteredWorld.features) {
  const id = String(feature.id ?? '').padStart(3, '0');
  const name = feature.properties?.name ?? '';
  if (!id || id === '000' || !name) continue;

  const d = roundPath(worldPathGen(feature));
  if (!d) continue;

  const [cx, cy] = worldPathGen.centroid(feature);
  const [[x0, y0], [x1, y1]] = worldPathGen.bounds(feature);
  const area = worldPathGen.area(feature);

  if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;

  worldFeatures.push({
    id,
    name,
    d,
    cx: roundNum(cx),
    cy: roundNum(cy),
    bbox: [roundNum(x0), roundNum(y0), roundNum(x1), roundNum(y1)],
    area: roundNum(area),
    small: area < 120,
  });
}

worldFeatures.sort((a, b) => a.name.localeCompare(b.name));

const outDir = path.resolve(process.cwd(), 'src', 'data');
fs.mkdirSync(outDir, { recursive: true });

const usOut = {
  viewBox: [0, 0, 975, 610],
  features: usFeatures,
};
const worldOut = {
  viewBox: [0, 0, 1000, 520],
  features: worldFeatures,
};

fs.writeFileSync(path.join(outDir, 'usMapPaths.json'), JSON.stringify(usOut));
fs.writeFileSync(path.join(outDir, 'worldMapPaths.json'), JSON.stringify(worldOut));

console.log(`Generated US map: ${usFeatures.length} states (${(fs.statSync(path.join(outDir, 'usMapPaths.json')).size / 1024).toFixed(1)} KB)`);
console.log(`Generated World map: ${worldFeatures.length} countries (${(fs.statSync(path.join(outDir, 'worldMapPaths.json')).size / 1024).toFixed(1)} KB)`);
