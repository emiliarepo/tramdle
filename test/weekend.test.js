import assert from 'node:assert/strict';
import test from 'node:test';
import { network } from '../dist/network.js';
import { weekend } from '../dist/weekend.js';

test('weekends keep all 21 line IDs and modes and reuse the 19 unchanged services', () => {
  assert.deepEqual(Object.keys(weekend).sort(), ['asOf', 'lines', 'stops']);
  assert.equal(weekend.asOf, network.asOf);
  assert.deepEqual(Object.keys(weekend.lines), Object.keys(network.lines));
  for (const [id, line] of Object.entries(network.lines)) {
    assert.equal(weekend.lines[id].mode, line.mode, id);
    if (id !== '1' && id !== '5') assert.equal(weekend.lines[id], line, id);
  }
});

test('1T and 5T run to Länsiterminaali 2 with the regular directional calls', () => {
  const [oneOut, oneBack] = network.lines['1'].patterns;
  const [fiveOut, fiveBack] = network.lines['5'].patterns;
  assert.equal(oneOut[0], 'Telakkakatu');
  assert.equal(fiveOut[0], 'Tahitinkatu');
  assert.deepEqual(weekend.lines['1'].patterns, [
    ['Länsiterminaali 2', 'Bunkkerinaukio', 'Huutokonttori', 'Hietalahti', 'Hietalahdentori',
      'Aleksant. teatteri', ...oneOut.slice(oneOut.indexOf('Fredrikinkatu'))],
    [...oneBack.slice(0, oneBack.indexOf('Fredrikinkatu') + 1), 'Hietalahdentori',
      'Kalevankatu', 'Huutokonttori', 'Bunkkerinaukio', 'Länsiterminaali 2'],
  ]);
  assert.deepEqual(weekend.lines['5'].patterns, [
    ['Länsiterminaali 2', 'Kanariankatu', ...fiveOut.slice(1)],
    [...fiveBack.slice(0, -1), 'Länsiterminaali 2'],
  ]);
});

test('only served stops remain, with weekend platform coordinates and searchable aliases', () => {
  const served = new Set(Object.values(weekend.lines).flatMap(line => line.patterns.flat()));
  assert.equal(served.size, 227);
  assert.deepEqual(new Set(Object.keys(weekend.stops)), served);
  const removed = Object.keys(network.stops).filter(name => !served.has(name));
  assert.deepEqual(removed, ['Perämiehenkatu', 'Tahitinkatu', 'Telakkakatu']);
  for (const name of served) {
    const stop = weekend.stops[name];
    assert.equal(stop.name, name);
    if (!network.stops[name]) continue;
    assert.deepEqual(stop.aliases, network.stops[name].aliases, name);
    if (name !== 'Eiran sairaala') assert.equal(stop, network.stops[name], name);
  }
  assert.deepEqual(weekend.stops['Eiran sairaala'], {
    name: 'Eiran sairaala', lat: 60.15835, lon: 24.941675, aliases: ['Eira sjukhus'],
  });
  assert.deepEqual(weekend.stops.Hietalahti, {
    name: 'Hietalahti', lat: 60.161442, lon: 24.924773, aliases: ['Sandviken'],
  });
  assert.deepEqual(weekend.stops.Kalevankatu, {
    name: 'Kalevankatu', lat: 60.162816, lon: 24.92488, aliases: [],
  });
});
