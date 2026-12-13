// Compare stop IDs one leg at a time. If one leg is a prefix of the other,
// prefer the earlier transfer. This also resolves ties across pattern variants.
function earlier(legs, other) {
  for (let i = 0; i < legs.length; i++) {
    const a = legs[i].path;
    const b = other[i].path;
    if (a === b) continue;
    for (let j = 0; j < Math.min(a.length, b.length); j++) {
      if (a[j] !== b[j]) return a[j] < b[j];
    }
    if (a.length !== b.length) return a.length < b.length;
  }
  return false;
}

/** Index a network once, then query exact one-, two- or three-line journeys. */
export function createSolver(network) {
  const lineIds = Object.keys(network.lines).sort();
  const stopIds = Object.keys(network.stops);
  const index = new Map(stopIds.map((id, i) => [id, i]));
  // One bit per stop lets us detect intersections without scanning both paths.
  const bits = stopIds.map((_, i) => 1n << BigInt(i));
  const outgoing = stopIds.map(() => []);
  const incoming = stopIds.map(() => []);
  const direct = stopIds.map(() => Array(stopIds.length));

  // Every occurrence is a possible boarding point. Never wrap a pattern or
  // continue past a repeated stop. Keep variants, since even a longer ride can
  // be the only one that avoids a stop on another leg.
  for (const [line, id] of lineIds.entries()) {
    for (const pattern of network.lines[id].patterns) {
      const positions = pattern.map(stop => index.get(stop));
      for (let i = 0; i < positions.length; i++) {
        const from = positions[i];
        let visited = bits[from];
        for (let j = i + 1; j < positions.length; j++) {
          const to = positions[j];
          if (visited & bits[to]) break;
          visited |= bits[to];
          const leg = {
            line, from, to, visited,
            afterBoarding: visited ^ bits[from],
            path: pattern.slice(i, j + 1),
          };
          outgoing[from].push(leg);
          incoming[to].push(leg);
          (direct[from][to] ??= []).push(leg);
        }
      }
    }
  }

  // A transfer can happen anywhere along a common stretch, but it has to
  // change the journey. If either line already makes both legs in sequence,
  // changing between them would only pad the number of transfers.
  function diverge(a, b) {
    if (a.line === b.line) return false;
    for (const ride of direct[a.from][b.to] ?? []) {
      if (ride.line !== a.line && ride.line !== b.line) continue;
      if (ride.path.length !== a.path.length + b.path.length - 1) continue;
      if (ride.visited !== (a.visited | b.visited)) continue;
      if (a.path.every((id, i) => ride.path[i] === id) &&
          b.path.every((id, i) => ride.path[i + a.path.length - 1] === id)) return false;
    }
    return true;
  }

  function routes(from, to, count = 3) {
    const start = index.get(from);
    const end = index.get(to);
    if (start === undefined || end === undefined || start === end) return [];
    const best = new Map();

    function consider(...legs) {
      // Fixed-length base-N keys sort in line ID order without delimiters.
      let key = 0;
      let stops = 0;
      for (const leg of legs) {
        key = key * lineIds.length + leg.line;
        stops += leg.path.length - 1;
      }
      const prev = best.get(key);
      if (!prev || stops < prev.stops || (stops === prev.stops && earlier(legs, prev.legs))) {
        best.set(key, { key, legs, stops });
      }
    }

    if (count === 1) {
      for (const leg of direct[start][end] ?? []) consider(leg);
    } else if (count === 2) {
      for (const first of outgoing[start]) {
        for (const last of direct[first.to][end] ?? []) {
          if (!(first.visited & last.afterBoarding) && diverge(first, last)) {
            consider(first, last);
          }
        }
      }
    } else if (count === 3) {
      // Join from both ends. The outer legs must be disjoint, and the middle
      // ride must connect their transfer stops in the correct direction.
      for (const first of outgoing[start]) {
        if (first.visited & bits[end]) continue;
        const connections = direct[first.to];
        for (const last of incoming[end]) {
          const middleLegs = connections[last.from];
          if (!middleLegs || (first.visited & last.visited)) continue;
          for (const middle of middleLegs) {
            if (middle.line === first.line || middle.line === last.line) continue;
            if (first.visited & middle.afterBoarding) continue;
            if (middle.visited & last.afterBoarding) continue;
            // Returning to a line is allowed only with an express shortcut.
            if (first.line === last.line && !middleLegs.some(ride =>
              ride.line === first.line && ride.path.length > middle.path.length)) continue;
            if (!diverge(first, middle) || !diverge(middle, last)) continue;
            consider(first, middle, last);
          }
        }
      }
    }

    return [...best.values()]
      .sort((a, b) => a.stops - b.stops || a.key - b.key)
      .map(({ legs, stops }) => ({
        lines: legs.map(leg => lineIds[leg.line]),
        legs: legs.map(leg => leg.path.slice()),
        stops,
      }));
  }

  return { routes };
}
