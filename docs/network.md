# Tramdle rail snapshot

The [generated network](../dist/network.js) adapts [HSL open data](https://www.hsl.fi/en/hsl/open-data),
© Helsinki Region Transport (HSL) 2026, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
HSL published this GTFS feed on 2026-12-12 at 07:31:10. Its [current ZIP](https://infopalvelut.storage.hsldev.com/gtfs/hsl.zip)
changes daily. The [archived copy](https://files.mobilitydatabase.org/mdb-865/mdb-865-202612130121/mdb-865-202612130121.zip)
has the same SHA-256 as the input used here, `e725e9436bfc63df5a8569547e3b11f1f9e74d56e30d052440d10a847cf14ac7`.

Save that archive locally as `hsl.zip`. From the repository root, run these commands with Python 3.9+ and Node 20+.

```sh
python3 scripts/import_hsl.py hsl.zip --date 2026-12-14
node --test test/network.test.js
```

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
