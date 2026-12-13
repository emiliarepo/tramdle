// A stop can be served in both directions on one line and in only one
// direction on another. I and P have one circular pattern each, with
// Rautatientori and Pasila repeated, so they use the next stop as a cue.
export function oneWay(line, stop) {
  if (line.patterns.length !== 2) return null;
  const [a, b] = line.patterns;
  if (a.includes(stop) === b.includes(stop)) return null;
  const direction = a.includes(stop) ? 0 : 1;
  return { direction, towards: line.patterns[direction].at(-1) };
}

export function boarding(line, leg) {
  const pattern = line.patterns.find(stops =>
    stops.some((stop, i) => stop === leg[0] && leg.every((id, j) => id === stops[i + j])));
  return pattern[0] === pattern.at(-1) ? { next: leg[1] } : { towards: pattern.at(-1) };
}

// Explain a failed guess using only the player's routes, never the secret.
// Work inwards from the two ends before looking at the middle connection.
function reachable(line, stop, reverse) {
  const result = new Set();
  for (const path of line.patterns) {
    const route = reverse ? path.slice().reverse() : path;
    for (let i = 0; i < route.length; i++) {
      if (route[i] !== stop) continue;
      for (let j = i + 1; j < route.length && route[j] !== stop; j++) result.add(route[j]);
    }
  }
  return result;
}

export function transferError(puzzle, draft) {
  const { from, to, stopLines, data } = puzzle;
  const [first, middle, last] = draft;
  const changing = (i, stop, other) => [...reachable(data.lines[draft[i]], stop, i === 2)]
    .filter(id => stopLines.get(id).includes(other));
  const starts = changing(0, from, middle);
  const ends = changing(2, to, middle);
  function restriction(i, stops) {
    for (const place of stops) {
      const line = draft[i];
      const call = oneWay(data.lines[line], place);
      if (call) return { error: 'oneWay', line, place, towards: call.towards, slots: [i] };
    }
  }
  if (!starts.length) return restriction(0, [from]);
  if (!ends.length) return restriction(2, [to]);
  if (starts.some(stop => {
    const reached = reachable(data.lines[middle], stop, false);
    return ends.some(end => reached.has(end));
  })) return;
  return restriction(1, [...starts, ...ends]) ?? restriction(0, [from]) ?? restriction(2, [to]);
}

export function platformsAt(puzzle, stop) {
  const groups = new Map();
  for (const id of puzzle.stopLines.get(stop)) {
    const line = puzzle.data.lines[id];
    if (!line.platforms) continue;
    line.patterns.forEach((path, direction) => {
      const index = path.indexOf(stop);
      if (index < 0 || index === path.length - 1) return;
      const code = line.platforms[direction][index];
      if (!groups.has(code)) groups.set(code, []);
      groups.get(code).push({ id, direction, next: path[index + 1], towards: path.at(-1),
        only: Boolean(oneWay(line, stop)) });
    });
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

// Keep arrival-only codes searchable too. They can differ from the code
// across the loop where the tram starts its next run.
export function platformIndex(puzzle) {
  const index = new Map([...puzzle.stopLines.keys()].map(id => [id, []]));
  for (const line of Object.values(puzzle.data.lines)) {
    line.platforms?.forEach((codes, direction) => {
      codes.forEach((code, i) => {
        const values = index.get(line.patterns[direction][i]);
        if (code && !values.includes(code)) values.push(code);
      });
    });
  }
  return index;
}
