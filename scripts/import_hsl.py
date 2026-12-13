#!/usr/bin/env python3
"""Build Tramdle's static rail network from a local HSL GTFS archive."""

import argparse
import csv
import io
import json
from collections import defaultdict
from datetime import date
from itertools import groupby
from pathlib import Path
from statistics import mean
from zipfile import ZipFile


OUTPUT = Path(__file__).resolve().parents[1] / "dist" / "network.js"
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


def active_trips(feed, day):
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

    routes = {
        r["route_id"]: r["route_short_name"] for r in rows(feed, "routes")
        if LINE_TYPES.get(r["route_short_name"]) == r["route_type"]
    }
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


def build_network(feed, day):
    info = next(rows(feed, "feed_info"))
    as_of = date.fromisoformat(info["feed_version"].split()[0])
    if not info["feed_start_date"] <= day.strftime("%Y%m%d") <= info["feed_end_date"]:
        raise ValueError(f"{day} is outside the feed's service dates")

    trips = active_trips(feed, day)
    stops = {r["stop_id"]: r for r in rows(feed, "stops")}
    candidates = trip_patterns(feed, trips, stops)
    lines = {}
    served = set()
    for line, route_type in LINE_TYPES.items():
        patterns = []
        directions = ("0",) if line in ("I", "P") else ("0", "1")
        for direction in directions:
            by_pattern = candidates[line, direction]
            if not by_pattern:
                raise ValueError(f"No trips for line {line}, direction {direction} on {day}")
            # Frequency first: M2 has occasional longer trips from Kivenlahti.
            best = min(by_pattern, key=lambda p: (-len(by_pattern[p]), -len(p), p))
            patterns.append(best)
            for platforms in by_pattern[best]:
                served.update(platforms)
            total = sum(map(len, by_pattern.values()))
            print(f"{line:>2} {direction}  {len(by_pattern[best]):3}/{total:3} trips  "
                  f"{len(best):2} stops  {best[0]} → {best[-1]}")
        lines[line] = {"mode": MODES[route_type], "patterns": patterns}
    return {"asOf": as_of.isoformat(), "stops": selected_stops(feed, stops, served), "lines": lines}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gtfs", type=Path, help="Local HSL GTFS ZIP")
    parser.add_argument("--date", type=date.fromisoformat, default=date(2026, 12, 14),
                        help="Service day (default 2026-12-14)")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    with ZipFile(args.gtfs) as feed:
        network = build_network(feed, args.date)
    source = (
        f"// Generated by scripts/import_hsl.py for {args.date} from © HSL {network['asOf']}.\n"
        "// https://www.hsl.fi/en/hsl/open-data · https://creativecommons.org/licenses/by/4.0/\n"
        f"export const network = {json.dumps(network, ensure_ascii=False, indent=2, allow_nan=False)};\n"
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(source.encode("utf-8"))
    print(f"Wrote {len(network['stops'])} stops and {len(network['lines'])} lines to {args.output}")


if __name__ == "__main__":
    main()
