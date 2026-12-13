import assert from 'node:assert/strict';
import test from 'node:test';
import { createSolver } from '../dist/solver.js';

function fixture(patterns) {
  const ids = new Set(Object.values(patterns).flat(2));
  const stops = Object.fromEntries([...ids].map(id => [
    id, { name: id, lat: 60, lon: 25, aliases: [] },
  ]));
  const lines = Object.fromEntries(Object.entries(patterns).map(([id, paths]) => [
    id, { mode: 'tram', patterns: paths },
  ]));
  return { asOf: '2026-01-01', stops, lines };
}

test('requires the exact line count and counts edges, including on longer legs', () => {
  const { routes } = createSolver(fixture({
    A: [['s', 'a']],
    B: [['a', 'b']],
    C: [['b', 't']],
    D: [['a', 'd', 't']],
    E: [['s', 't']],
  }));
  assert.deepEqual(routes('s', 't', 1), [
    { lines: ['E'], legs: [['s', 't']], stops: 1 },
  ]);
  assert.deepEqual(routes('s', 't', 2), [
    { lines: ['A', 'D'], legs: [['s', 'a'], ['a', 'd', 't']], stops: 3 },
  ]);
  const three = [{ lines: ['A', 'B', 'C'], legs: [['s', 'a'], ['a', 'b'], ['b', 't']], stops: 3 }];
  assert.deepEqual(routes('s', 't', 3), three);
  assert.deepEqual(routes('s', 't'), three);
  assert.deepEqual(routes('t', 's'), []);
});

test('keeps the cheapest variant, resolves ties by stop ID, and sorts by cost then line ID', () => {
  const patterns = {
    Z: [['s', 'd', 't']],
    A: [['s', 'a', 'b', 't'], ['s', 'z', 't'], ['s', 'a', 't'], ['s', 'a', 't']],
    2: [['s', 't']],
    10: [['s', 't']],
  };
  const expected = [
    { lines: ['10'], legs: [['s', 't']], stops: 1 },
    { lines: ['2'], legs: [['s', 't']], stops: 1 },
    { lines: ['A'], legs: [['s', 'a', 't']], stops: 2 },
    { lines: ['Z'], legs: [['s', 'd', 't']], stops: 2 },
  ];
  assert.deepEqual(createSolver(fixture(patterns)).routes('s', 't', 1), expected);
  patterns.A.reverse();
  assert.deepEqual(createSolver(fixture(patterns)).routes('s', 't', 1), expected);
});

test('a change must do more than switch between identical service', () => {
  const path = ['s', 'x', 'y', 'z', 't'];
  const { routes } = createSolver(fixture({ C: [path], B: [path], A: [path] }));
  assert.deepEqual(routes('s', 't', 2), []);
  assert.deepEqual(routes('s', 't'), []);
  const fork = createSolver(fixture({
    A: [['s', 'x', 'y', 'a']], B: [['b', 'x', 'y', 'z']], C: [['z', 't']],
  }));
  assert.deepEqual(fork.routes('s', 't'), [
    { lines: ['A', 'B', 'C'], legs: [['s', 'x'], ['x', 'y', 'z'], ['z', 't']], stops: 4 },
  ]);
});

test('a local line can be reboarded after taking an express shortcut', () => {
  const { routes } = createSolver(fixture({
    local: [['s', 'x', 'a', 'y', 't']],
    fast: [['s', 'x', 'y', 't']],
    shortcut: [['x', 'y']],
    slow: [['x', 'a', 'y']],
  }));
  // The fast line already covers the whole journey, so changing from
  // local to fast just for its middle stretch is redundant.
  assert.ok(routes('s', 't').some(r => r.lines.join() === 'local,shortcut,local'));
  assert.ok(!routes('s', 't').some(r => r.lines.join() === 'fast,slow,fast'));
});

test('minimizes the whole trip even if the best first transfer is farther away', () => {
  const { routes } = createSolver(fixture({
    A: [['s', 'x', 'y']],
    B: [['x', 'u', 'v', 'y', 'z']],
    C: [['z', 't']],
    D: [['x', 'z']],
  }));
  assert.deepEqual(routes('s', 't'), [
    { lines: ['A', 'D', 'C'], legs: [['s', 'x'], ['x', 'z'], ['z', 't']], stops: 3 },
    { lines: ['A', 'B', 'C'], legs: [['s', 'x', 'y'], ['y', 'z'], ['z', 't']], stops: 4 },
  ]);
});

test('boards any occurrence on a ring but never wraps or crosses a repeated stop', () => {
  const { routes } = createSolver(fixture({
    I: [['hub', 'west', 'airport', 'east', 'hub', 'end']],
    P: [['end', 'hub', 'east', 'airport', 'west', 'hub']],
  }));
  assert.deepEqual(routes('west', 'east', 1), [
    { lines: ['I'], legs: [['west', 'airport', 'east']], stops: 2 },
  ]);
  assert.deepEqual(routes('east', 'west', 1), [
    { lines: ['P'], legs: [['east', 'airport', 'west']], stops: 2 },
  ]);
  assert.deepEqual(routes('hub', 'end', 1), [
    { lines: ['I'], legs: [['hub', 'end']], stops: 1 },
  ]);
  assert.deepEqual(routes('hub', 'hub', 1), []);
  const ring = createSolver(fixture({ R: [['s', 'x', 'a', 'x', 't']] }));
  assert.deepEqual(ring.routes('s', 't', 1), []);
  assert.deepEqual(ring.routes('t', 's', 1), []);
  const closed = createSolver(fixture({ I: [['hub', 'x', 'y', 'hub']] }));
  assert.deepEqual(closed.routes('y', 'x', 1), []);
});

test('cannot splice patterns, reuse a line, or add a zero-length transfer', () => {
  const { routes } = createSolver(fixture({
    A: [['s', 'x'], ['x', 't'], ['y', 't']],
    B: [['x', 'y'], ['x', 'x']],
    C: [['x', 't']],
  }));
  assert.deepEqual(routes('s', 't', 1), []);
  assert.deepEqual(routes('s', 't', 2), [
    { lines: ['A', 'C'], legs: [['s', 'x'], ['x', 't']], stops: 2 },
  ]);
  assert.deepEqual(routes('s', 't', 3), []);
});

test('transfers require identical stop IDs and a forward middle ride', () => {
  const network = fixture({ A: [['s', 'x']], B: [['y', 'x']], C: [['y', 't']] });
  network.stops.x.name = network.stops.y.name;
  network.stops.y.aliases = ['x'];
  const { routes } = createSolver(network);
  assert.deepEqual(routes('s', 't', 2), []);
  assert.deepEqual(routes('s', 't', 3), []);
  assert.deepEqual(routes('s', 'x', 0), []);
  assert.deepEqual(routes('s', 't', 4), []);
  assert.deepEqual(routes('missing', 't'), []);
  assert.deepEqual(routes('s', 'missing', 1), []);
});

test('rejects repeated stops on adjacent and nonadjacent legs', () => {
  const two = createSolver(fixture({ A: [['s', 'x']], B: [['x', 's', 't']] }));
  assert.deepEqual(two.routes('s', 't', 2), []);
  for (const middle of [['x', 's', 'y'], ['x', 't', 'y']]) {
    const { routes } = createSolver(fixture({ A: [['s', 'x']], B: [middle], C: [['y', 't']] }));
    assert.deepEqual(routes('s', 't'), []);
  }
  const outer = createSolver(fixture({
    A: [['s', 'u', 'x']], B: [['x', 'y']], C: [['y', 'u', 't']],
  }));
  assert.deepEqual(outer.routes('s', 't'), []);
});

test('keeps a longer leg when the locally shortest ride repeats a later stop', () => {
  const { routes } = createSolver(fixture({
    A: [['s', 'u', 'x'], ['s', 'a', 'b', 'x']],
    B: [['x', 'y']],
    C: [['y', 'u', 't']],
  }));
  const expected = [{
    lines: ['A', 'B', 'C'], legs: [['s', 'a', 'b', 'x'], ['x', 'y'], ['y', 'u', 't']], stops: 6,
  }];
  assert.deepEqual(routes('s', 't'), expected);
  const [trip] = routes('s', 't');
  trip.lines.reverse();
  trip.legs[0].pop();
  assert.deepEqual(routes('s', 't'), expected);
});

test('distinguishes stops beyond the first 64 IDs', () => {
  const ids = Array.from({ length: 67 }, (_, i) => 's' + i);
  const legs = [ids.slice(0, 23), ids.slice(22, 45), ids.slice(44)];
  const { routes } = createSolver(fixture({ A: [legs[0]], B: [legs[1]], C: [legs[2]] }));
  assert.deepEqual(routes('s0', 's66'), [
    { lines: ['A', 'B', 'C'], legs, stops: 66 },
  ]);
});
