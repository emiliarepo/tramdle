import test from 'node:test';
import assert from 'node:assert/strict';
import { checkGuess, localDay, puzzleFor } from '../dist/game.js';
import { createSolver } from '../dist/solver.js';
import { platformsAt, platformIndex, boarding, oneWay } from '../dist/directions.js';
import { layout } from '../dist/map/layout.js';
import { camera, routeVisible } from '../dist/map/camera.js';
import { days } from '../dist/days.js';
import { prepareTrack } from '../dist/map/tracks.js';
import { findStops } from '../dist/map.js';

const sunday = localDay(Date.parse('2026-12-13T10:00:00Z'));
const weekend = puzzleFor(sunday);
const weekday = puzzleFor(sunday + 1);

test('panning away restores the network only after the route leaves the frame', () => {
  const segment = (x, y, u, v) => ({ points: [{ px: x, py: y }, { px: u, py: v }] });
  const outside = segment(-100, 110, 110, -100);
  assert.equal(routeVisible([outside], 300, 240), false);
  assert.equal(routeVisible([segment(0, 3, 310, 3)], 300, 240), false);
  assert.equal(routeVisible([outside, segment(-15, 60, 350, 60)], 300, 240), true);
  assert.equal(routeVisible([segment(-50, -50, 350, 350)], 300, 240), true);
});

test('every daily map keeps the two pins clear of each other and the controls', () => {
  const service = [layout(weekday), layout(weekend)];
  for (const [i, pair] of days.entries()) {
    const { stations } = service[Number(i % 7 === 0 || i % 7 === 6)];
    const pins = pair.map(id => stations.get(id));
    const context = pins.concat(['Rautatientori', 'Pasila', 'Ooppera', 'Sörnäinen'].map(id => stations.get(id)));
    for (const [width, height] of [[306, 218], [374, 336], [440, 550], [520, 206], [880, 752]]) {
      const { cx, cy, scale } = camera(width, height, pins, context);
      assert.ok(Math.hypot(pins[0].x - pins[1].x, pins[0].y - pins[1].y) * scale > 44);
      for (const pin of pins) {
        const x = (pin.x - cx) * scale + width / 2;
        const y = (pin.y - cy) * scale + height / 2;
        assert.ok(x > 18 && x < width - 18 && y > 18 && y < height - 18, pin.id);
        assert.ok(x < width - 64 || (y > 140 && y < height - 64), pin.id);
        assert.ok(x > 154 || y < height - 38, pin.id);
      }
    }
  }
});

for (const puzzle of [weekday, weekend]) {
  const name = puzzle.isWeekend ? 'weekend' : 'weekday';
  test(`all ${name} calls and only scheduled corridors are drawn`, () => {
    const { stations, corridors, trace } = layout(puzzle);
    assert.deepEqual(new Set(stations.keys()), new Set(Object.keys(puzzle.data.stops)));
    const used = new Set();
    function key(id, a, b) {
      return id + ' ' + [a, b].map(p => [p.x, p.y].join()).sort().join(' ');
    }
    for (const [id, line] of Object.entries(puzzle.data.lines)) {
      for (const pattern of line.patterns) {
        const { points } = trace(id, pattern);
        let cursor = 0;
        for (const [i, point] of points.entries()) {
          if (point.id === pattern[cursor]) cursor++;
          if (i) used.add(key(id, points[i - 1], point));
        }
        assert.equal(cursor, pattern.length, id);
      }
    }
    for (const band of corridors) {
      const { points, offsets } = prepareTrack(band);
      assert.ok(offsets.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)));
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
        assert.ok(dx || dy, 'Two stops at the same position');
        assert.ok(!dx || !dy || dx === dy, `${a.id} → ${b.id}`);
        for (const id of band.ids) assert.ok(used.has(key(id, a, b)), key(id, a, b));
      }
    }
  });

  test(`${name} railway runs straight through the Ilmala tram interchange`, () => {
    const { trace, stations } = layout(puzzle);
    const ilmala = stations.get('Ilmala');
    const { points } = trace('E', ['Pasila', 'Huopalahti']);
    const i = points.indexOf(ilmala);
    assert.ok(i > 0 && i < points.length - 1);
    const before = points[i - 1], after = points[i + 1];
    assert.ok(before.x > ilmala.x && ilmala.x > after.x);
    assert.ok(before.y > ilmala.y && ilmala.y > after.y);
    assert.equal(trace('9', ['Uutiskatu', 'Ilmala']).points.at(-1), ilmala);
    assert.ok(!ilmala.calls.includes('E'));
  });

  test(`${name} stop arrows follow the schedule in the permitted direction`, () => {
    const { stations, corridors, trace } = layout(puzzle);
    const calls = [...stations.values()].flatMap(stop => stop.restrictions);
    assert.equal(calls.length, puzzle.isWeekend ? 16 : 14);
    for (const stop of stations.values()) {
      for (const { id, direction, towards, angle } of stop.restrictions) {
        const line = puzzle.data.lines[id];
        assert.ok(line.patterns[direction].includes(stop.id));
        assert.equal(line.patterns[direction].at(-1), towards);
        assert.ok(!line.patterns[1 - direction].includes(stop.id));
        assert.ok(Number.isFinite(angle));
      }
    }
    const loop = corridors.find(c => c.points.some(s => s.id === 'Maistraatintori'));
    assert.equal(loop.flow, 1);
    const inbound = trace('12', ['Kaisaniemenpuisto', 'Rautatientori']);
    assert.ok(!inbound.points.some(p => p.id === 'Helsingin yliopisto'));
    assert.deepEqual(loop.points.filter(s => s.id).map(s => s.id),
      ['Esterinportti', 'Maistraatintori', 'Palkkatilanportti']);
    assert.equal(oneWay(puzzle.data.lines['9'], 'Esterinportti'), null);
    assert.deepEqual(oneWay(puzzle.data.lines['11'], 'Esterinportti'),
      { direction: 0, towards: 'Maistraatintori' });
  });

  test(`${name} platforms keep opposite sides of the street separate`, () => {
    const platforms = new Map(platformsAt(puzzle, 'Palkkatilanportti'));
    assert.equal(platforms.size, 2);
    assert.deepEqual(platforms.get('H0629').map(c => c.id), ['2', '7', '11', '13']);
    assert.deepEqual(platforms.get('H0630').map(c => c.id), ['2', '7']);
    assert.ok(platforms.get('H0629').every(c => c.next === 'Pasila'));
    assert.ok(platforms.get('H0630').every(c => c.next === 'Eläintarha'));
    assert.deepEqual(platforms.get('H0629').filter(c => c.only).map(c => c.id), ['11', '13']);
    assert.deepEqual(platformsAt(puzzle, 'Kaarlenkatu').map(([code]) => code), ['H0257']);
    for (const stop of puzzle.stopLines.keys()) {
      for (const [code, calls] of platformsAt(puzzle, stop)) {
        assert.match(code, /^[HEV]\d{4}$/);
        for (const call of calls) {
          const path = puzzle.data.lines[call.id].patterns[call.direction];
          assert.equal(path[path.indexOf(stop) + 1], call.next);
          assert.equal(path.at(-1), call.towards);
        }
      }
    }
  });
}

test('map search finds aliases, full platform codes and names without accents', () => {
  const stops = weekday.data.stops;
  assert.equal(findStops(stops, 'Böle')[0], 'Pasila');
  assert.equal(findStops(stops, 'SORNA')[0], 'Sörnäinen');
  assert.equal(findStops(stops, 'Päärautatieasema')[0], 'Rautatientori');
  const codes = platformIndex(weekday);
  assert.deepEqual(findStops(stops, ' h0630 ', codes), ['Palkkatilanportti']);
  assert.deepEqual(findStops(stops, 'H0880', codes), ['Koirasaaret']);
  assert.deepEqual(findStops(stops, 'H0881', codes), ['Koirasaaret']);
  assert.deepEqual(platformsAt(weekday, 'Koirasaaret').map(([code]) => code), ['H0881']);
  assert.deepEqual(findStops(stops, ' '), []);
});

test('one-way validation identifies the exact line and direction without giving away a solution', () => {
  const from = 'Helsingin yliopisto', to = 'Merisotilaantori';
  const trips = new Map(createSolver(weekday.data).routes(from, to).map(r => [r.lines.join(), r]));
  const p = { ...weekday, from, to, trips };
  assert.deepEqual(checkGuess(['12', '5', '4'], p, []), {
    error: 'oneWay', line: '12', place: from, towards: 'Yliskylän keskusta', slots: [0],
  });
});

test('ring services use the next station instead of an ambiguous terminal', () => {
  const { I, P } = weekday.data.lines;
  assert.equal(oneWay(I, 'Pasila'), null);
  assert.deepEqual(boarding(I, ['Pasila', 'Käpylä']), { next: 'Käpylä' });
  assert.deepEqual(boarding(I, ['Pasila', 'Rautatientori']), { next: 'Rautatientori' });
  assert.deepEqual(boarding(P, ['Pasila', 'Ilmala']), { next: 'Ilmala' });
  assert.deepEqual(boarding(weekday.data.lines['9'], ['Fleminginkatu', 'Helsinginkatu']),
    { towards: 'Länsiterminaali 2' });
});
