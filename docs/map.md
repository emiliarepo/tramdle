# Drawing Helsinki’s rail network

The map is a schematic. A long street can shrink to free up space for an interchange, and nearby platforms can share one name. The rail data determines where a passenger can travel.

## Reading the map

- A white bar with a dark rim connects lines at a junction. At a crossing without a marker, the lines pass one another.
- A triangle points in the direction a tram serves a one-way stop. If some lines run both ways, select one line to see the restrictions that apply to it. Small white arrows show the direction of travel.
- A and B mark the daily endpoints. In a saved trip, 1 and 2 mark the transfers.
- Selecting a stop opens its departures by platform. Searching for an exact code moves that platform to the top. An arrival-only code stays visible even when the return service boards elsewhere.
- Colour identifies the service. When several trains or metros share a track, they share one stroke. Selecting a line reveals its individual stops.
- While following a line or trip, grey dots and names give context on nearby streets. Pan away from the route to see the local network in colour. Use the button at the top left to return to the same direction or trip.

## From calls to curves

1. [The diagram](../dist/map/diagram.js) places stops and bends on a grid centred at Rautatientori. Every segment is horizontal, vertical or diagonal at 45 degrees. Repeat an interchange by name to connect corridors. The order of IDs in a corridor sets the lane order.
2. [Layout](../dist/map/layout.js) traces consecutive scheduled calls along each line. It can pass a station without adding a stop, as E does at Ilmala. The two directions of tram 12 take different approaches to Rautatientori. In West Pasila the loop goes from Esterinportti through Maistraatintori to Palkkatilanportti.
3. [Track drawing](../dist/map/tracks.js) offsets the lanes at bends and paints one-way arrows from the actual direction of travel. [The shoreline](../dist/map/coast.js) supplies simplified landmarks.
4. [Framing](../dist/map/camera.js) keeps the endpoints clear of controls. [Labels](../dist/map/labels.js) place the marked stops first, followed by major stations, route numbers and local stops as space allows. Longer names can wrap or use a short leader line.
5. [The map panel](../dist/map.js) uses the same service patterns as [the solver](solver.md). Selecting a direction, viewing a guess or searching a platform changes the view without changing the puzzle.

The coast uses the same grid as the tracks. Keep platforms clear of the shore and leave water between bridgeheads. The [shoreline tests](../test/coast.test.js) check every station and the set of crossings on both calendars.

After changing service data or coordinates, run `npm test`. The [map tests](../test/map.test.js) check weekday and weekend coverage, scheduled use of every drawn segment, one-way stops and endpoint visibility. Review the central junctions in both themes and on a phone as well.

## Design references

The approach to junctions and parallel lines draws on [TfL’s line diagram standard](https://content.tfl.gov.uk/tfl-line-diagram-standard.pdf). The [survey of transit map design](https://onlinelibrary.wiley.com/doi/10.1111/cgf.14030) informed the spacing and label priorities. Tramdle has its own layout, shoreline and typography.

[HSL’s tram colour key](https://www.sttinfo.fi/files/4396/72145235/417045/fi#page=1) and the [Crown Bridges project](https://www.hsl.fi/hsl/kruunusillat) informed the [screen palette](../dist/livery.js). The badges use light or dark lettering for contrast. Guess feedback uses its own colours and symbols.
