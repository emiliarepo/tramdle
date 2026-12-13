import { diagram } from './diagram.js';
import { oneWay } from '../directions.js';
import { lineColor } from '../livery.js';

// Connect each consecutive pair of actual calls through the corresponding
// drawing. An express train can pass several stations without calling, and
// the two directions of a tram can use different streets.
export function layout(puzzle) {
  const { stations, corridors } = diagram(puzzle.isWeekend);
  const links = new Map(Object.keys(puzzle.data.lines).map(id => [id, new Map()]));
  const add = (edges, id, path) => {
    if (!edges.has(id)) edges.set(id, []);
    edges.get(id).push(path);
  };

  for (const stop of stations.values()) {
    stop.calls = puzzle.stopLines.get(stop.id);
    stop.bands = [];
    stop.restrictions = [];
  }
  for (const band of corridors) {
    // Orange metro and violet train services share a stroke on their trunks.
    band.colors = [...new Set(band.ids.map(lineColor))];
    let last = 0;
    band.points.forEach((s, i) => {
      if (!s.id) return;
      s.bands.push({ band, i });
      if (i > last) {
        const path = band.points.slice(last, i + 1);
        for (const id of band.ids) {
          add(links.get(id), path[0].id, path);
          add(links.get(id), s.id, path.slice().reverse());
        }
      }
      last = i;
    });
  }

  function section(id, from, to) {
    const edges = links.get(id);
    const queue = [[stations.get(from)]];
    const seen = new Set([from]);
    for (const path of queue) {
      for (const edge of edges.get(path.at(-1).id) ?? []) {
        const next = edge.at(-1).id;
        if (seen.has(next)) continue;
        const extended = path.concat(edge.slice(1));
        if (next === to) return extended;
        seen.add(next);
        queue.push(extended);
      }
    }
    throw new Error(`Missing track for ${id} from ${from} to ${to}`);
  }
  function trace(id, path) {
    const points = [stations.get(path[0])];
    for (let i = 1; i < path.length; i++) {
      points.push(...section(id, path[i - 1], path[i]).slice(1));
    }
    return { id, path, points, colors: [lineColor(id)] };
  }

  for (const stop of stations.values()) {
    for (const id of stop.calls) {
      const line = puzzle.data.lines[id];
      const restriction = oneWay(line, stop.id);
      if (!restriction) continue;
      const path = line.patterns[restriction.direction];
      const next = section(id, stop.id, path[path.indexOf(stop.id) + 1])[1];
      const angle = Math.atan2(next.y - stop.y, next.x - stop.x);
      stop.restrictions.push({ id, angle, ...restriction });
    }
  }
  // Identify one-way streets from actual traversals, independently of
  // whether individual stops on a two-way street are served both ways.
  const outgoing = new Map();
  for (const [id, line] of Object.entries(puzzle.data.lines)) {
    for (const pattern of line.patterns) {
      const { points } = trace(id, pattern);
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1];
        if (!outgoing.has(from)) outgoing.set(from, new Set());
        outgoing.get(from).add(points[i]);
      }
    }
  }
  for (const band of corridors) {
    const [a, b] = band.points;
    const forward = outgoing.get(a)?.has(b);
    const backward = outgoing.get(b)?.has(a);
    band.flow = forward && !backward ? 1 : backward && !forward ? -1 : 0;
  }
  return { stations, corridors, trace };
}
