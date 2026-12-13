import test from 'node:test';
import assert from 'node:assert/strict';
import { water, islands } from '../dist/map/coast.js';
import { diagram, grid } from '../dist/map/diagram.js';

const edges = polygon => polygon.map((point, i) => [polygon.at(i - 1), point]);
const shore = [...water, ...islands].flatMap(edges);

// Each shoreline crossing toggles land/sea, including the land inside islands.
function atSea(x, y) {
  let wet = false;
  for (const [[a, b], [c, d]] of shore) {
    if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) wet = !wet;
  }
  return wet;
}

function clearance(x, y, [[a, b], [c, d]]) {
  const u = c - a, v = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v)));
  return Math.hypot(x - a - t * u, y - b - t * v);
}

const crossings = new Set([
  'Kaisaniemenpuisto–Hakaniemi', 'Snellmaninkatu–Hakaniemi', 'Ritarihuone–Tove Janssonin p.',
  'Kalasatama–Kulosaari', 'Kulosaari–Herttoniemi', 'Puotila–Rastila',
  'Merihaka–Nihti', 'Nihti–Korkeasaari', 'Sompasaari–Korkeasaari', 'Korkeasaari–Kruunuvuori',
  'Kaapelitehdas–Crusellinsilta', 'Ruoholahti–Lauttasaari', 'Lauttasaari–Koivusaari',
  'Koivusaari–Keilaniemi',
]);

for (const weekend of [false, true]) {
  const day = weekend ? 'weekend' : 'weekday';
  const { stations, corridors } = diagram(weekend);
  test(`all ${day} stops are on land with room for rounded shores`, () => {
    for (const stop of stations.values()) {
      const x = stop.x / grid, y = stop.y / grid;
      assert.equal(atSea(x, y), false, stop.id);
      assert.ok(shore.every(edge => clearance(x, y, edge) >= 1.5), stop.id);
    }
  });

  test(`only the planned ${day} bridges and tunnels cross water`, () => {
    const actual = new Set();
    for (const { points } of corridors) {
      let start = points[0].id, wet = false;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const steps = Math.ceil(2 * Math.hypot(b.x - a.x, b.y - a.y) / grid);
        for (let j = 1; j <= steps && !wet; j++) {
          wet = atSea((a.x + (b.x - a.x) * j / steps) / grid,
            (a.y + (b.y - a.y) * j / steps) / grid);
        }
        if (!b.id) continue;
        if (wet) actual.add(start + '–' + b.id);
        start = b.id;
        wet = false;
      }
    }
    assert.deepEqual(actual, crossings);
  });
}
