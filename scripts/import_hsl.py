#!/usr/bin/env python3
"""Build Tramdle's static rail network from a local HSL GTFS archive."""

import argparse
import csv
import io
import json
from collections import Counter, defaultdict
from datetime import date
from itertools import groupby
from pathlib import Path
from statistics import mean
from zipfile import ZipFile


OUTPUT = Path(__file__).resolve().parents[1] / "dist" / "network.js"
WEEKEND_ROUTES = {"1": "1T", "5": "5T"}
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
MODES = {"0": "tram", "900": "light", "1": "metro", "109": "train"}
LINE_TYPES = {
    **{str(i): "0" for i in range(1, 14)},
    "15": "900",
    "M1": "1",
    "M2": "1",
    **dict.fromkeys(("A", "E", "I", "P", "K"), "109"),
}
INTERCHANGES = {
    "Helsinki": "Rautatientori",
    "Päärautatieasema": "Rautatientori",
    "Pasilan asema": "Pasila",
    "Huopalahden asema": "Huopalahti",
    "Leppävaaran asema": "Leppävaara",
    "Oulunkylän asema": "Oulunkylä",
    "Kalasatama/Leonkatu": "Kalasatama",
    "Ilmalantori": "Ilmala",
    "Kaisaniemenkatu": "Helsingin yliopisto",
    "Kampintori": "Kamppi",
}


def rows(feed, table, *, trip_ids=None):
    with io.TextIOWrapper(feed.open(table + ".txt"), encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        fields = next(reader)
        # Avoid building millions of dictionaries for unrelated stop_times rows.
        trip_index = fields.index("trip_id") if trip_ids is not None else None
        for values in reader:
            if values and (trip_index is None or values[trip_index] in trip_ids):
                yield dict(zip(fields, values))


def stop_name(raw):
    name = raw.strip().removesuffix(" (M)")
    return INTERCHANGES.get(name, name)


def active_trips(feed, day, *, weekend=False):
    ymd = day.strftime("%Y%m%d")
    weekday = WEEKDAYS[day.weekday()]
    services = {
        r["service_id"] for r in rows(feed, "calendar")
        if r["start_date"] <= ymd <= r["end_date"] and r[weekday] == "1"
    }
    for r in rows(feed, "calendar_dates"):
        if r["date"] == ymd:
            if r["exception_type"] == "1":
                services.add(r["service_id"])
            elif r["exception_type"] == "2":
                services.discard(r["service_id"])

    # Select the regular T services instead of the isolated plain 1 and 5 trips.
    names = WEEKEND_ROUTES if weekend else {}
    lines = {(names.get(line, line), kind): line for line, kind in LINE_TYPES.items()}
    routes = {}
    for r in rows(feed, "routes"):
        key = (r["route_short_name"], r["route_type"])
        if key in lines:
            routes[r["route_id"]] = lines[key]
    return {
        r["trip_id"]: (routes[r["route_id"]], r["direction_id"])
        for r in rows(feed, "trips")
        if r["route_id"] in routes and r["service_id"] in services
    }


def trip_patterns(feed, trips, stops):
    # Stream the >1 GB table and store only this service day's rail calls.
    calls = defaultdict(list)
    for row in rows(feed, "stop_times", trip_ids=trips):
        if row["pickup_type"] == row["drop_off_type"] == "1":
            continue
        calls[row["trip_id"]].append((int(row["stop_sequence"]), row["stop_id"]))

    candidates = defaultdict(lambda: defaultdict(list))
    for trip, line_direction in trips.items():
        platforms = [sid for _, sid in sorted(calls[trip])]
        names = (stop_name(stops[sid]["stop_name"]) for sid in platforms)
        # Collapse consecutive platforms only. Ring Rail visits Pasila twice.
        pattern = tuple(name for name, _ in groupby(names))
        if len(pattern) < 2:
            raise ValueError(f"Missing or incomplete stop sequence for {trip}")
        candidates[line_direction][pattern].append(platforms)
    return candidates


def selected_stops(feed, stops, served):
    translations = defaultdict(set)
    if "translations.txt" in feed.namelist():
        for row in rows(feed, "translations"):
            if row["table_name"] == "stops" and row["field_name"] == "stop_name":
                translations[row["field_value"]].add(row["translation"])

    groups = defaultdict(list)
    for sid in served:
        groups[stop_name(stops[sid]["stop_name"])].append(stops[sid])

    result = {}
    for name, platforms in sorted(groups.items()):
        aliases = set()
        for platform in platforms:
            raw = platform["stop_name"]
            aliases.add(raw)
            aliases.update(translations[raw])
        result[name] = {
            "name": name,
            "lat": round(mean(float(p["stop_lat"]) for p in platforms), 6),
            "lon": round(mean(float(p["stop_lon"]) for p in platforms), 6),
            "aliases": sorted(aliases - {name, ""}),
        }
    return result


def platform_codes(trips, stops):
    """Keep actual tram platform codes in order, even at shared names."""
    def sequence(trip):
        codes = []
        for _, group in groupby(trip, key=lambda sid: stop_name(stops[sid]["stop_name"])):
            # At a double call use the boarding platform for the first stop,
            # the arrival platform for the last, as at Koirasaaret.
            platform = list(group)[0 if codes else -1]
            codes.append(stops[platform].get("stop_code", ""))
        return tuple(codes)

    counts = Counter(sequence(trip) for trip in trips)
    return list(min(counts, key=lambda seq: (-counts[seq], seq)))


def build_network(feed, day, *, weekend=False):
    info = next(rows(feed, "feed_info"))
    as_of = date.fromisoformat(info["feed_version"].split()[0])
    if not info["feed_start_date"] <= day.strftime("%Y%m%d") <= info["feed_end_date"]:
        raise ValueError(f"{day} is outside the feed's service dates")

    trips = active_trips(feed, day, weekend=weekend)
    stops = {r["stop_id"]: r for r in rows(feed, "stops")}
    candidates = trip_patterns(feed, trips, stops)
    lines = {}
    served = set()
    for line, route_type in LINE_TYPES.items():
        patterns = []
        codes = []
        directions = ("0",) if line in ("I", "P") else ("0", "1")
        for direction in directions:
            by_pattern = candidates[line, direction]
            if not by_pattern:
                raise ValueError(f"No trips for line {line}, direction {direction} on {day}")
            # Frequency first: M2 has occasional longer trips from Kivenlahti.
            best = min(by_pattern, key=lambda p: (-len(by_pattern[p]), -len(p), p))
            patterns.append(list(best))
            if route_type in ("0", "900"):
                codes.append(platform_codes(by_pattern[best], stops))
            for platforms in by_pattern[best]:
                served.update(platforms)
            total = sum(map(len, by_pattern.values()))
            print(f"{line:>2} {direction}  {len(by_pattern[best]):3}/{total:3} trips  "
                  f"{len(best):2} stops  {best[0]} → {best[-1]}")
        lines[line] = {"mode": MODES[route_type], "patterns": patterns}
        if codes:
            lines[line]["platforms"] = codes
    return {"asOf": as_of.isoformat(), "stops": selected_stops(feed, stops, served), "lines": lines}


def js_data(data):
    return json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)


def weekend_source(network, base):
    # The weekday export is a JSON literal generated by this same script.
    source = base.read_text(encoding="utf-8")
    literal = source.partition("export const network = ")[2]
    weekday = json.loads(literal.strip().removesuffix(";"))
    if weekday["asOf"] != network["asOf"] or weekday["lines"].keys() != network["lines"].keys():
        raise ValueError(f"Regenerate {base} from the same feed before importing the weekend")

    def changes(section):
        return {k: v for k, v in network[section].items() if weekday[section].get(k) != v}

    removed = sorted(weekday["stops"].keys() - network["stops"].keys())
    return (
        "import { network } from './network.js';\n\n"
        f"const changedLines = {js_data(changes('lines'))};\n"
        f"const changedStops = {js_data(changes('stops'))};\n"
        "const stops = { ...network.stops, ...changedStops };\n"
        f"for (const name of {json.dumps(removed, ensure_ascii=False)}) delete stops[name];\n\n"
        "export const weekend = {\n"
        "  asOf: network.asOf,\n"
        "  stops,\n"
        "  lines: { ...network.lines, ...changedLines },\n"
        "};\n"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gtfs", type=Path, help="Local HSL GTFS ZIP")
    parser.add_argument("--weekend", action="store_true", help="Generate the weekend delta with 1T and 5T")
    parser.add_argument("--date", type=date.fromisoformat,
                        help="Service day (default 2026-12-14, or 2026-12-13 with --weekend)")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    day = args.date or date(2026, 12, 13 if args.weekend else 14)
    output = args.output or (OUTPUT.with_name("weekend.js") if args.weekend else OUTPUT)
    if args.weekend and output.name == "network.js":
        parser.error("The weekend module imports network.js and needs a different filename")
    with ZipFile(args.gtfs) as feed:
        network = build_network(feed, day, weekend=args.weekend)
    source = (
        f"// Generated by scripts/import_hsl.py for {day} from © HSL {network['asOf']}.\n"
        "// https://www.hsl.fi/en/hsl/open-data · https://creativecommons.org/licenses/by/4.0/\n"
    )
    if args.weekend:
        base = output.with_name("network.js")
        source += weekend_source(network, base if base.exists() else OUTPUT)
    else:
        source += f"export const network = {js_data(network)};\n"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(source.encode("utf-8"))
    print(f"Wrote {len(network['stops'])} stops and {len(network['lines'])} lines to {output}")


if __name__ == "__main__":
    main()
