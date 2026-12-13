# Tramdle rail snapshot

The [generated network](../dist/network.js) adapts [HSL open data](https://www.hsl.fi/en/hsl/open-data),
© Helsinki Region Transport (HSL) 2026, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
HSL published this GTFS feed on 2026-12-12 at 07:31:10. Its [current ZIP](https://infopalvelut.storage.hsldev.com/gtfs/hsl.zip)
changes daily. The [archived copy](https://files.mobilitydatabase.org/mdb-865/mdb-865-202612130121/mdb-865-202612130121.zip)
has the same SHA-256 as the input used here, `e725e9436bfc63df5a8569547e3b11f1f9e74d56e30d052440d10a847cf14ac7`.

Save that archive locally as `hsl.zip`. From the repository root, run these commands with Python 3.9+ and Node 20+.

```sh
python3 scripts/import_hsl.py hsl.zip --date 2026-12-14
python3 scripts/import_hsl.py hsl.zip --weekend
node --test test/network.test.js test/weekend.test.js
```

The second command generates [the weekend module](../dist/weekend.js) for Sunday,
13 December 2026. It compares the result with the weekday module from the same
feed and imports that module at runtime. Both tests run offline without the ZIP.

## Weekday service

The importer applies the service calendar and exceptions for Monday, 14 December.
It counts whole trips in stop sequence order for each line and direction. The most
frequent normalized sequence wins, with ties broken by length (longer first),
then by stop IDs. The 40 selected patterns cover 4,073 of 4,165 trips on trams
1–13, light rail 15, metro M1 and M2, and trains A, E, I, P and K. For example,
132 eastbound M2 trips start at Tapiola and only eight start at Kivenlahti.
I and P each have one direction. Each pattern ends at its last scheduled call.

The 228 stop IDs are Finnish display names. The importer removes trailing `(M)`,
combines named interchanges listed in [the script](../scripts/import_hsl.py),
and collapses adjacent repeats such as Koirasaaret on tram 11. It keeps both
visits to Pasila on each ring train. Aliases include alternate Finnish platform
names and HSL's Swedish translations. Coordinates average the distinct platforms
in the selected trips. This puzzle snapshot omits timetables, variant services,
walking distances and live disruptions.

For trams and light rail, each direction also includes an array of HSL stop
codes in the same order as the calls. The most frequent platform sequence
for the selected pattern wins. When a terminus has two consecutive calls,
the importer uses the last for boarding and the first for arrivals.
The map groups departures by code. For instance, Palkkatilanportti H0629
serves lines 2, 7, 11 and 13 towards Pasila, while H0630 serves 2 and 7
towards Eläintarha. The shared name remains the transfer point.

## Weekend service

The `weekend` export keeps the same 21 line IDs and modes as `network`. The
importer selects 1T and 5T under IDs `1` and `5`, excluding the single Sunday trip
on each plain route. Both trams serve Länsiterminaali 2. The other 19 lines
reuse their weekday patterns. The 40 selected patterns cover 3,000 of 3,187
Sunday trips on the selected routes. Repeating the weekend import with
`--date 2026-12-12` and `--date 2026-12-19` gave identical patterns and stops
on both Saturdays.

The 227 weekend stops include Hietalahti and Kalevankatu in place of
Perämiehenkatu, Tahitinkatu and Telakkakatu. Eiran sairaala keeps its alias
and uses the coordinates of the platforms still served.
