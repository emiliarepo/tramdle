import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_GUESSES, blank, checkGuess, feedback, lines, localDay, nextMidnight, outcome,
  puzzleFor, restore, shareGrid, sharedSections, statistics, lineName,
} from '../dist/game.js';
import { days } from '../dist/days.js';

const start = localDay(Date.parse('2026-12-13T10:00:00Z'));

test('everyone on the same Helsinki date gets one challenge', () => {
  assert.equal(localDay(Date.parse('2026-12-12T21:59:59Z')), start - 1);
  assert.equal(localDay(Date.parse('2026-12-12T22:00:00Z')), start);
  assert.equal(localDay(Date.parse('2026-12-13T13:59:59-08:00')), start);
  assert.equal(localDay(Date.parse('2026-12-14T06:00:00+08:00')), start + 1);
  assert.equal(puzzleFor(start).date, '2026-12-13');
  assert.equal(puzzleFor(start).number, 1);
  assert.equal(puzzleFor(start + days.length).number, 1 + days.length);
  assert.deepEqual(puzzleFor(start).answer, puzzleFor(start).answer);
  assert.equal(puzzleFor(start).isWeekend, true);
  assert.equal(puzzleFor(start + 1).isWeekend, false);
  assert.equal(lineName('5', puzzleFor(start + 1)), '5');
  assert.equal(lineName('1', puzzleFor(start + days.length)), '1T');
});

test('next Helsinki midnight respects winter, summer and 23/25 hour Sundays', () => {
  for (const [now, reset] of [
    ['2026-12-13T21:59:59.999Z', '2026-12-13T22:00:00Z'],
    ['2027-03-27T22:00:00Z', '2027-03-28T21:00:00Z'],
    ['2027-06-15T20:20:00Z', '2027-06-15T21:00:00Z'],
    ['2027-10-30T21:00:00Z', '2027-10-31T22:00:00Z'],
    ['2027-12-31T22:00:00Z', '2028-01-01T22:00:00Z'],
  ]) assert.equal(nextMidnight(Date.parse(now)), Date.parse(reset));
});

test('every date has many valid trips but just one winning combination', () => {
  const seen = new Set();
  const used = new Set();
  const clues = new Set();
  assert.ok(days.length >= 365 * 3);
  assert.equal(days.length % 7, 0);
  let longer = 0;
  for (const [day, pair] of days.entries()) {
    const p = puzzleFor(start + day);
    const id = pair.slice().sort().join('|');
    assert.deepEqual(pair, [p.from, p.to]);
    assert.ok(!seen.has(id), id);
    seen.add(id);
    assert.ok(p.trips.size >= 12, id);
    assert.equal(p.stopLines.size, p.isWeekend ? 227 : 228);
    assert.equal(p.isWeekend, [0, 6].includes(new Date(p.date).getUTCDay()));
    assert.deepEqual(p.answer.legs.slice(1).map(leg => leg[0]), p.hints, id);
    assert.ok(p.answer.lines.some(line => p.data.lines[line].mode === 'tram'));
    p.answer.lines.forEach(line => used.add(line));
    let correct = 0;
    for (const [key, route] of p.trips) {
      const match = route === p.answer;
      const row = feedback(route.lines, p);
      row.forEach(status => clues.add(status));
      assert.equal(row.every(f => f === 'right'), match, id);
      assert.equal(checkGuess(route.lines, p, []).key, key, id);
      assert.equal(outcome(p, { guesses: [key] }), match ? 'win' : null);
      if (match) correct++;
    }
    assert.equal(correct, 1, id);
    if (p.answer.stops > [...p.trips.values()][0].stops) longer++;
  }
  assert.ok(longer > days.length / 2);
  assert.deepEqual(used, new Set(lines));
  assert.deepEqual(clues, new Set(['right', 'elsewhere', 'parallel', 'absent']));
});

test('same-track clues require a shared stop pair in the correct direction and mode', () => {
  const p = puzzleFor(start);
  for (let i = 0; i < 3; i++) {
    for (const candidate of p.shared[i]) {
      const line = p.data.lines[candidate];
      assert.equal(line.mode, p.data.lines[p.answer.lines[i]].mode);
      const leg = p.answer.legs[i];
      assert.ok(leg.slice(1).some((stop, j) => line.patterns.some(pattern =>
        pattern.some((x, k) => x === leg[j] && pattern[k + 1] === stop))));
    }
  }
  // With a repeated guess, award the matching slot before testing other slots.
  const example = {
    answer: { lines: ['2', 'M2', '9'] },
    shared: [new Set(['4']), new Set(['M1']), new Set(['3'])],
  };
  assert.deepEqual(feedback(['4', 'M1', '9'], example), ['parallel', 'parallel', 'right']);
  assert.deepEqual(feedback(['9', 'M2', '2'], example), ['elsewhere', 'right', 'elsewhere']);
  assert.deepEqual(feedback(['2', 'M1', '2'], example), ['right', 'parallel', 'absent']);
});

test('the coastal express shares a corridor with local trains even when it skips stops', () => {
  const { data } = puzzleFor(start);
  const [express, local, metro] = sharedSections(data, {
    lines: ['E', 'A', 'M1'],
    legs: [['Huopalahti', 'Leppävaara'], ['Ilmala', 'Pasila'], ['Kamppi', 'Rautatientori']],
  });
  assert.deepEqual(express, new Set(['A', 'E']));
  assert.deepEqual(local, new Set(['A', 'E', 'I']));
  assert.deepEqual(metro, new Set(['M1', 'M2']));
  assert.ok(!data.lines.E.patterns.flat().includes('Ilmala'));
});

test('invalid attempts and repeated guesses give actionable feedback', () => {
  const p = puzzleFor(start);
  const check = (guess, history = []) => checkGuess(guess, p, history);
  assert.equal(check(['1', null, '2']).error, 'incomplete');
  assert.equal(check(['2', '2', '5']).error, 'distinct');
  assert.equal(check(['2', '1', '2']).error, 'shortcut');
  assert.equal(check(['1', '7', '2']).error, 'origin');
  assert.equal(check(['11', '7', '13']).error, 'destination');
  assert.equal(check(['11', '15', '2']).error, 'disconnected');
  assert.equal(check(['12', '3', '4'], ['12,3,4']).error, 'duplicate');
  assert.equal(check(['12', '3', '4']).key, '12,3,4');
});

test('only valid saved data is accepted, and solving closes the board', () => {
  const p = puzzleFor(start);
  const winner = p.answer.lines.join(',');
  const wrong = [...p.trips.keys()].filter(k => k !== winner);
  const data = { ...p, guesses: ['fake', wrong[0], wrong[0]], draft: ['2', '15', 'N'], hints: 1 };
  const state = restore(p, data);
  assert.deepEqual(state, { guesses: [wrong[0]], draft: ['2', '15', null], hints: 1 });
  assert.equal(outcome(p, state), null);
  assert.deepEqual(restore(puzzleFor(start + 1), data), blank());
  data.guesses.push(winner, wrong[1]);
  const solved = restore(p, data);
  assert.equal(outcome(p, solved), 'win');
  assert.equal(solved.guesses.length, 2);
  assert.deepEqual(solved.draft, blank().draft);
  assert.ok(shareGrid(p, solved).endsWith('\n🟩🟩🟩'));
  assert.doesNotMatch(shareGrid(p, solved), /[A-Za-z0-9]/);
  const failed = restore(p, { ...data, guesses: [...wrong, winner] });
  assert.equal(outcome(p, failed), 'loss');
  assert.equal(failed.guesses.length, MAX_GUESSES);
  assert.equal(outcome(p, { guesses: [...wrong.slice(0, 5), winner] }), 'win');
});

test('local streak survives an unplayed today and resets on misses and losses', () => {
  const history = new Map([[2, 1], [1, 2], [3, 0], [4, 6], [6, 2], [7, 3], [8, 3], [10, 0]]);
  assert.deepEqual(statistics(history, 9), {
    played: 7, wins: 6, percentage: 86, longest: 3, current: 3, distribution: [1, 2, 2, 0, 0, 1],
  });
  assert.equal(statistics(history, 10).current, 0);
  assert.equal(statistics(history, 6).current, 1);
  assert.equal(statistics(new Map([[1, 1]]), 3).current, 0);
  assert.equal(statistics(new Map(), 10).percentage, 0);
});
