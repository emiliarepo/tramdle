import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { network } from '../dist/network.js';

const { lines, stops } = network;

test('the snapshot contains exactly the requested lines and their full directional patterns', () => {
  assert.deepEqual(Object.keys(network).sort(), ['asOf', 'lines', 'stops']);
  assert.equal(network.asOf, '2026-12-12');
  // Counts of passenger stops on the selected trips in GTFS direction order.
  const expected = {
    tram: {
      1: [27, 27], 2: [18, 17], 3: [26, 25], 4: [22, 23], 5: [17, 18],
      6: [23, 21], 7: [30, 29], 8: [15, 15], 9: [27, 27], 10: [18, 18],
      11: [17, 17], 12: [13, 12], 13: [13, 13],
    },
    light: { 15: [34, 34] },
    metro: { M1: [27, 27], M2: [19, 19] },
    train: { A: [8, 8], E: [11, 11], I: [26], P: [26], K: [15, 15] },
  };
  assert.equal(Object.keys(lines).length, 21);
  for (const [mode, group] of Object.entries(expected)) {
    for (const [id, lengths] of Object.entries(group)) {
      const { patterns } = lines[id];
      if (mode === 'tram' || mode === 'light') {
        assert.deepEqual(lines[id].platforms.map(codes => codes.length), lengths);
        for (const code of lines[id].platforms.flat()) assert.match(code, /^[HEV]\d{4}$/);
      }
      assert.equal(lines[id].mode, mode, id);
      assert.deepEqual(patterns.map(p => p.length), lengths, id);
      if (patterns.length === 2) {
        const [outbound, inbound] = patterns;
        assert.notEqual(outbound[0], outbound.at(-1), id);
        assert.equal(outbound[0], inbound.at(-1), id);
        assert.equal(inbound[0], outbound.at(-1), id);
      }
      for (const pattern of patterns) {
        assert.ok(Array.isArray(pattern) && pattern.length >= 2, id);
        for (const [index, name] of pattern.entries()) {
          assert.equal(typeof name, 'string');
          assert.notEqual(name, pattern[index - 1], `${id} repeats ${name}`);
        }
      }
    }
  }
});

test('all and only served stops have unique names, aliases and regional coordinates', () => {
  const served = new Set(Object.values(lines).flatMap(line => line.patterns.flat()));
  assert.equal(served.size, 228);
  assert.deepEqual(new Set(Object.keys(stops)), served);
  const labels = new Set();
  for (const [id, stop] of Object.entries(stops)) {
    assert.deepEqual(Object.keys(stop).sort(), ['aliases', 'lat', 'lon', 'name']);
    assert.equal(stop.name, id);
    assert.doesNotMatch(id, /\(M\)$/);
    assert.ok(Number.isFinite(stop.lat) && stop.lat > 60 && stop.lat < 60.5, id);
    assert.ok(Number.isFinite(stop.lon) && stop.lon > 24.5 && stop.lon < 25.3, id);
    assert.ok(Array.isArray(stop.aliases));
    for (const label of [id, ...stop.aliases]) {
      assert.ok(label && label === label.trim(), id);
      assert.ok(!labels.has(label.toLowerCase()), label);
      labels.add(label.toLowerCase());
    }
  }
});

test('interchanges share a single ID and keep searchable platform names', () => {
  const aliases = {
    Rautatientori: ['Helsinki', 'Päärautatieasema', 'Järnvägstorget'],
    Pasila: ['Pasilan asema', 'Böle'],
    Huopalahti: ['Huopalahden asema'],
    Leppävaara: ['Leppävaaran asema'],
    Oulunkylä: ['Oulunkylän asema'],
    Kalasatama: ['Kalasatama/Leonkatu'],
    Ilmala: ['Ilmalantori'],
    'Helsingin yliopisto': ['Kaisaniemenkatu'],
    Kamppi: ['Kampintori'],
    Sörnäinen: ['Sörnäinen (M)'],
  };
  for (const [id, names] of Object.entries(aliases)) {
    for (const alias of names) assert.ok(stops[id].aliases.includes(alias), alias);
  }
  for (const id of ['3', '5', '6', '7', '9', '12', 'M1', 'M2', 'A', 'E', 'I', 'P', 'K']) {
    assert.ok(lines[id].patterns.every(pattern => pattern.includes('Rautatientori')), id);
  }
  const [light] = lines['15'].patterns;
  const transfers = [
    'Itäkeskus', 'Oulunkylä', 'Huopalahti', 'Leppävaara', 'Aalto-yliopisto', 'Keilaniemi',
  ];
  assert.deepEqual(light.filter(s => transfers.includes(s)), transfers);
});

test('tram patterns keep one-way stops and end at their actual terminals', () => {
  const [outbound, inbound] = lines['9'].patterns;
  assert.ok(outbound.includes('Kaarlenkatu') && !outbound.includes('Helsinginkatu'));
  assert.ok(inbound.includes('Helsinginkatu') && !inbound.includes('Kaarlenkatu'));
  assert.deepEqual(lines['2'].patterns[0].slice(-3), ['Pasila', 'Asemapäällikönkatu', 'Messukeskus']);
  assert.deepEqual(lines['2'].patterns[1].slice(0, 2), ['Messukeskus', 'Pasila']);
  assert.deepEqual(lines['11'].patterns[1].slice(-2), ['Haakoninlahdenpuisto', 'Koirasaaret']);
  assert.deepEqual(lines['12'].patterns[0].slice(0, 3),
    ['Rautatientori', 'Helsingin yliopisto', 'Kaisaniemenpuisto']);
  assert.deepEqual(lines['12'].patterns[1].slice(-2), ['Kaisaniemenpuisto', 'Rautatientori']);
  assert.deepEqual(lines['13'].patterns[0].slice(-3), ['Pasila', 'Esterinportti', 'Maistraatintori']);
  assert.deepEqual(lines['13'].patterns[1].slice(0, 3), ['Maistraatintori', 'Palkkatilanportti', 'Pasila']);
});

test('the usual metro termini win over the less frequent cross-branch trips', () => {
  const ends = pattern => [pattern[0], pattern.at(-1)];
  assert.deepEqual(lines.M1.patterns.map(ends), [
    ['Kivenlahti', 'Vuosaari'], ['Vuosaari', 'Kivenlahti'],
  ]);
  assert.deepEqual(lines.M2.patterns.map(ends), [
    ['Tapiola', 'Mellunmäki'], ['Mellunmäki', 'Tapiola'],
  ]);
});

test('I and P follow opposite ring directions with both scheduled visits to Pasila', () => {
  const [i] = lines.I.patterns;
  const [p] = lines.P.patterns;
  assert.deepEqual(i.slice(0, 4), ['Rautatientori', 'Pasila', 'Käpylä', 'Oulunkylä']);
  assert.deepEqual(i.slice(-4), ['Huopalahti', 'Ilmala', 'Pasila', 'Rautatientori']);
  assert.deepEqual(i.slice(8, 13), ['Tikkurila', 'Hiekkaharju', 'Leinelä', 'Lentoasema', 'Aviapolis']);
  assert.deepEqual(p, i.toReversed());
});

test('importer applies calendar exceptions and counts normalized trips in sequence order', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'tramdle-gtfs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const routes = ['route_id,route_short_name,route_type'];
  const trips = ['trip_id,route_id,direction_id,service_id'];
  const times = ['\uFEFFtrip_id,stop_sequence,stop_id,pickup_type,drop_off_type'];
  function addTrip(line, direction, service, calls) {
    const id = trips.length;
    trips.push(`${id},${line},${direction},${service}`);
    // Out-of-order rows with nonconsecutive numeric sequences and a pass-through point.
    calls.map((stop, i) => `${id},${i ? 9 + i : 2},${stop},${stop === 4 ? '1,1' : '0,0'}`)
      .reverse().forEach(row => times.push(row));
  }
  const types = { tram: 0, light: 900, metro: 1, train: 109 };
  for (const [line, { mode }] of Object.entries(lines)) {
    routes.push(`${line},${line},${types[mode]}`);
    if (['I', 'P'].includes(line)) {
      addTrip(line, 0, 'regular', [2, 3, 2]);
    } else {
      addTrip(line, 0, 'regular', [1, 4, 2, 3]);
      addTrip(line, 1, 'regular', [3, 2]);
    }
  }
  // Two equivalent trips beat one longer variant only if both exceptions apply.
  addTrip('1', 0, 'extra', [2, 3]);
  for (const service of ['regular', 'cancelled', 'expired', 'otherDay']) {
    addTrip('1', 0, service, [1, 5, 3]);
  }
  const tables = {
    feed_info: ['feed_version,feed_start_date,feed_end_date', '2026-12-12 07:31:10,20261211,20261220'],
    calendar: ['service_id,monday,start_date,end_date', 'regular,1,20261214,20261214',
      'cancelled,1,20261211,20261220', 'expired,1,20261211,20261213', 'otherDay,0,20261211,20261220'],
    calendar_dates: ['service_id,date,exception_type', 'extra,20261214,1', 'cancelled,20261214,2'],
    stops: ['stop_id,stop_name,stop_lat,stop_lon', '1,Helsinki,60.1,24.8', '2,Päärautatieasema,60.2,25',
      '3,Pasilan asema,60.3,25', '4,Pass through,60.4,25', '5,Detour,60.5,25'],
    routes, trips, stop_times: times,
  };
  const files = Object.entries(tables).map(([name, rows]) => {
    writeFileSync(join(dir, name + '.txt'), rows.join('\n'));
    return name + '.txt';
  });
  const importer = fileURLToPath(new URL('../scripts/import_hsl.py', import.meta.url));
  execFileSync('python3', ['-m', 'zipfile', '-c', 'feed.zip', ...files], { cwd: dir });
  execFileSync('python3', [importer, 'feed.zip', '--output', 'network.mjs'], { cwd: dir });
  const { network: built } = await import(pathToFileURL(join(dir, 'network.mjs')));
  assert.deepEqual(built.lines['1'].patterns, [['Rautatientori', 'Pasila'], ['Pasila', 'Rautatientori']]);
  assert.deepEqual(built.lines.I.patterns, [['Rautatientori', 'Pasila', 'Rautatientori']]);
  assert.deepEqual(Object.keys(built.stops).sort(), ['Pasila', 'Rautatientori']);
  assert.deepEqual(built.stops.Rautatientori, {
    name: 'Rautatientori', lat: 60.15, lon: 24.9, aliases: ['Helsinki', 'Päärautatieasema'],
  });
});
