# Directed routes

Create one solver per network and reuse it across stop pairs. The module works
in Node and the browser. Pass stop IDs as strings.

```js
import { createSolver } from './dist/solver.js';

const { routes } = createSolver(network);
const triples = routes(from, to);    // Exactly three distinct lines
const pairs = routes(from, to, 2);   // Exactly two distinct lines
const direct = routes(from, to, 1);
```

Each result has `lines` in travel order, a `legs` array of stop ID arrays, and
`stops` equal to the number of edges ridden. A transfer stop appears at the end
of one leg and the start of the next. No other stop can repeat. Unknown or
identical endpoints, unsupported counts and impossible trips return `[]`.

Each leg follows at least one edge in a single directed pattern. Boarding is
allowed at any occurrence of a stop, but a ride ends at or before the end of
that pattern, even on a ring. Transfers require the same stop ID. Lines may
share track before or after a transfer.

The solver keeps the cheapest trip for each ordered line sequence. For equal
costs within a sequence it compares stop IDs leg by leg, preferring the shorter
leg when one is a prefix of the other. Results sort by `stops` and then by
line sequence. All ID comparisons use JavaScript string order.

The index stores forward rides by origin, destination and endpoint pair.
Three-line queries join the possible first and last rides through a direct
middle ride. A bit per stop tracks overlap across legs. Alternate rides stay
in the index because a longer one can avoid a stop required on another leg.
The solver retains no per-query results, so scanning a catalog does not grow
a cache of past trips.
