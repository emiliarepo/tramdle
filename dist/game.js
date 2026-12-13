import { days } from './days.js';
import { weekend } from './weekend.js';
import { network } from './network.js';
import { createSolver } from './solver.js';
import { transferError } from './directions.js';

export const MAX_GUESSES = 6;
export const timeZone = 'Europe/Helsinki';
export const lines = [...Object.keys(network.lines).filter(id => !isNaN(Number(id))), 'M1', 'M2', 'A', 'E', 'I', 'K', 'P'];
const services = new Map();

function service(data) {
  if (!services.has(data)) {
    const stopLines = new Map(Object.keys(data.stops).map(id => [
      id, lines.filter(line => data.lines[line].patterns.some(pattern => pattern.includes(id))),
    ]));
    const shared = new Map();
    for (const id of lines) {
      for (const pattern of data.lines[id].patterns) {
        for (const section of sections(data, id, pattern)) {
          if (!shared.has(section)) shared.set(section, new Set());
          shared.get(section).add(id);
        }
      }
    }
    services.set(data, { ...createSolver(data), stopLines, shared });
  }
  return services.get(data);
}
const dayLength = 86400000;
const launch = Date.UTC(2026, 11, 13) / dayLength;
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});

// Treat the Helsinki calendar date as an integer, independent of the device
// time zone and the length of a particular day at daylight-saving boundaries.
export function localDay(time = Date.now()) {
  const values = {};
  for (const { type, value } of calendar.formatToParts(time)) values[type] = Number(value);
  return Date.UTC(values.year, values.month - 1, values.day) / dayLength;
}

export function nextMidnight(time = Date.now()) {
  const day = localDay(time);
  // Helsinki midnight is on a whole UTC minute, including both DST changes.
  let low = Math.floor(time / 60000);
  let high = low + 26 * 60;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (localDay(mid * 60000) === day) low = mid;
    else high = mid;
  }
  return high * 60000;
}

// Mix the local day into a stable unsigned 32-bit value. The list stores
// endpoints only. When the calendar wraps, the same pair can get a new answer.
function seed(day) {
  let x = Math.imul(day ^ 0x91e10da5, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0xc2b2ae35);
  return (x ^ (x >>> 13)) >>> 0;
}

// Expand only the coastal express for track comparisons. The skipped
// stations are never boarding points or transfers for the E train.
function* sections(data, id, path) {
  const { mode } = data.lines[id];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (id === 'E') {
      const local = data.lines.A.patterns.find(stops =>
        stops.includes(a) && stops.indexOf(b) > stops.indexOf(a));
      if (local) {
        yield* sections(data, 'A', local.slice(local.indexOf(a), local.indexOf(b) + 1));
        continue;
      }
    }
    yield mode + '|' + a + '|' + b;
  }
}

export function sharedSections(data, trip) {
  const { shared } = service(data);
  return trip.legs.map((leg, i) => {
    const matches = new Set();
    for (const section of sections(data, trip.lines[i], leg)) {
      for (const id of shared.get(section)) matches.add(id);
    }
    return matches;
  });
}

export function puzzleFor(day = localDay()) {
  const sinceLaunch = day - launch;
  const index = ((sinceLaunch % days.length) + days.length) % days.length;
  const [from, to] = days[index];
  const isWeekend = index % 7 === 0 || index % 7 === 6;
  const data = isWeekend ? weekend : network;
  const { routes, stopLines } = service(data);
  const options = routes(from, to);
  // Pick a mystery trip, not the most efficient one. Keep the answer centred
  // on trams and avoid very long detours. All valid routes remain guessable.
  const trams = options.filter(r => r.lines.some(id => data.lines[id].mode === 'tram'));
  const pool = trams.filter(r => r.stops <= Math.max(19, trams[0].stops + 11));
  const answer = pool[seed(day) % pool.length];
  const trips = new Map(options.map(route => [route.lines.join(','), route]));
  return {
    day, number: (sinceLaunch < 0 ? index : sinceLaunch) + 1,
    date: new Date(day * dayLength).toISOString().slice(0, 10),
    from, to, trips, answer, data, stopLines, isWeekend,
    shared: sharedSections(data, answer),
    hints: answer.legs.slice(1).map(leg => leg[0]),
  };
}

export function lineName(id, puzzle) {
  return puzzle.isWeekend && (id === '1' || id === '5') ? id + 'T' : id;
}

export function feedback(guess, puzzle) {
  const remaining = puzzle.answer.lines.slice();
  const result = guess.map((id, i) => {
    if (remaining[i] !== id) return null;
    remaining[i] = null;
    return 'right';
  });
  return result.map((status, i) => {
    if (status) return status;
    const pos = remaining.indexOf(guess[i]);
    if (pos !== -1) {
      remaining[pos] = null;
      return 'elsewhere';
    }
    return puzzle.shared[i].has(guess[i]) ? 'parallel' : 'absent';
  });
}

export function checkGuess(draft, puzzle, guesses) {
  if (draft.length !== 3 || draft.some(id => !lines.includes(id))) return { error: 'incomplete' };
  const network = puzzle.data;
  if (draft[0] === draft[1]) return { error: 'distinct', slots: [0, 1] };
  if (draft[1] === draft[2]) return { error: 'distinct', slots: [1, 2] };
  const key = draft.join(',');
  if (guesses.includes(key)) return { error: 'duplicate' };
  if (puzzle.trips.has(key)) return { key };

  const [start, middle, end] = draft;
  if (start === end) return { error: 'shortcut', slots: [0, 2] };
  if (!network.lines[start].patterns.some(seq => seq.slice(0, -1).includes(puzzle.from))) {
    return { error: 'origin', line: start, place: puzzle.from, slots: [0] };
  }
  if (!network.lines[end].patterns.some(seq => seq.slice(1).includes(puzzle.to))) {
    return { error: 'destination', line: end, place: puzzle.to, slots: [2] };
  }
  for (const [i, a, b] of [[0, start, middle], [1, middle, end]]) {
    if (!network.lines[a].patterns.some(seq => seq.slice(1).some(stop =>
      network.lines[b].patterns.some(path => path.slice(0, -1).includes(stop))))) {
      return { error: 'disconnected', a, b, slots: [i, i + 1] };
    }
  }
  return transferError(puzzle, draft) ?? { error: 'backtrack', slots: [0, 1, 2] };
}

export const blank = () => ({ guesses: [], draft: [null, null, null], hints: 0 });

export function outcome(puzzle, state) {
  const { guesses } = state;
  if (puzzle.trips.get(guesses.at(-1)) === puzzle.answer) return 'win';
  return guesses.length >= MAX_GUESSES ? 'loss' : null;
}

// Trust only locally valid guesses when restoring a saved board. Never use a
// previously saved answer or score to decide the result of the current puzzle.
export function restore(puzzle, saved) {
  const state = blank();
  if (!saved || saved.date !== puzzle.date || saved.from !== puzzle.from || saved.to !== puzzle.to) {
    return state;
  }
  if (Array.isArray(saved.guesses)) {
    for (const key of saved.guesses) {
      if (puzzle.trips.has(key) && !state.guesses.includes(key)) state.guesses.push(key);
      if (outcome(puzzle, state)) break;
    }
  }
  if ([1, 2].includes(saved.hints)) state.hints = saved.hints;
  if (!outcome(puzzle, state) && Array.isArray(saved.draft) && saved.draft.length === 3) {
    state.draft = saved.draft.map(id => lines.includes(id) ? id : null);
  }
  return state;
}

export function statistics(records, today) {
  const distribution = Array(MAX_GUESSES).fill(0);
  let wins = 0, played = 0, current = 0, longest = 0, previous;
  for (const [day, score] of [...records].sort(([a], [b]) => a - b)) {
    if (day > today || !Number.isInteger(score) || score < 0 || score > MAX_GUESSES) continue;
    played++;
    if (score > 0) {
      wins++;
      distribution[score - 1]++;
      current = previous === day - 1 ? current + 1 : 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
    previous = day;
  }
  if (previous < today - 1) current = 0;
  return { played, wins, current, longest, distribution, percentage: played ? Math.round(wins * 100 / played) : 0 };
}

export function shareGrid(puzzle, state) {
  const symbols = { right: '🟩', elsewhere: '🟨', parallel: '🟦', absent: '⬜' };
  return state.guesses.map(key => feedback(puzzle.trips.get(key).lines, puzzle)
    .map(status => symbols[status]).join('')).join('\n');
}
