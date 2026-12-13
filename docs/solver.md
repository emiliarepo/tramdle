# Directed routes

Create one solver per network and reuse it across stop pairs. The module works
in Node and the browser. Pass stop IDs as strings.

```js
import { createSolver } from './dist/solver.js';
import { network } from './dist/network.js';

const from = 'Hakaniemi';
const to = 'Ilmala';
const { routes } = createSolver(network);
const triples = routes(from, to);    // Three rides with two transfers
const pairs = routes(from, to, 2);   // Two rides with one transfer
const direct = routes(from, to, 1);
```

Each result has `lines` in travel order, a `legs` array of stop ID arrays, and
`stops` equal to the number of edges ridden. A transfer stop appears at the end
of one leg and the start of the next. No other stop can repeat. Unknown or
identical endpoints, unsupported counts and impossible trips return `[]`.

Each leg follows at least one edge in a single directed pattern. Boarding is
allowed at any occurrence of a stop, but a ride ends at or before the end of
that pattern, even on a ring. Transfers require the same stop ID. Lines may
share track before or after a transfer. Each transfer must change lines and
alter the ride. If either of two consecutive lines already serves their full
combined stop sequence, changing between those lines adds nothing. Returning
to the first line is allowed only if the middle ride skips stops between the
two transfers.

The solver keeps the trip with the fewest stops for **each** ordered line
sequence. For ties within a sequence it compares stop IDs leg by leg,
preferring the shorter leg when one is a prefix of the other. Results sort
by `stops` and then by line sequence. All ID comparisons use JavaScript
string order.

The index stores forward rides by origin, destination and endpoint pair.
Three-line queries join the possible first and last rides through a direct
middle ride. A bit per stop tracks overlap across legs. Alternate rides stay
in the index because a longer one can avoid a stop required on another leg.
The solver retains no per-query results, so scanning a catalog does not grow
a cache of past trips.

## Choosing the daily route

The [catalogue generator](../scripts/generate-days.js) skips direct journeys
and keeps pairs that have between 12 and 65 legal three-ride combinations.
Each pair has at least four possible middle lines. It samples 208 weeks of
distinct pairs with a fixed seed, starting on Sunday 13 December 2026.
The Saturday and Sunday slots use weekend service.

The [game](../dist/game.js) counts calendar days in Europe/Helsinki and
selects one trip from that day's possible combinations. The answer includes
a tram. Its stop count is capped at the larger of 19 and 11 more than the
shortest tram option. Players may submit any legal combination regardless of
that cap. After 208 weeks the endpoints cycle, with a new date seed.

Clues mark exact matches first, then consume unused matches in other
positions. A remaining guess earns a shared-track clue when it covers a
directed section of the secret leg on the same mode. The E train uses the
local A stopping pattern to identify shared track on the coastal railway.
Its skipped stops stay out of the solver and itinerary.
