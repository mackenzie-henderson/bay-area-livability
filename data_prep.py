"""
Builds the slim GeoJSON the map needs from the full livability GeoJSON.

The source file has one column per month (2015-01-31 ... 2026-08-31) for each ZIP
code. This module collapses those into yearly average rents, derives rent change,
and keeps only the fields the front end uses. It also rounds coordinates, which
cuts the file size a lot.

Run by hand to write a file (this is how the file is built for deployment):
    python data_prep.py data/bay_area_livability_by_zip.geojson static/data/zips.json
"""

import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path
from statistics import fmean

MONTH_COLUMN = re.compile(r"^(\d{4})-\d{2}-\d{2}$")

# 4 decimals of lon/lat is about 11 meters, which is plenty for a ZIP code choropleth
# at this map's zoom range. It takes the file from ~5.9 MB to ~4.9 MB (0.9 MB gzipped).
# Use 5 if you ever need to zoom in further.
COORD_DECIMALS = 4

# If a ZIP has no data at all for a year, copy the average from the previous
# year, up to this many years back. 0 turns the copying off.
MAX_FILL_YEARS = 1

# Per-square-mile amenity columns passed through to the front end.
AMENITY_FIELDS = [
    "Grocery_Per_Sq_Mile",
    "Food_Drink_Per_Sq_Mile",
    "Healthcare_Per_Sq_Mile",
    "Education_Per_Sq_Mile",
    "Recreation_Per_Sq_Mile",
]


def _num(value):
    """Return value as a finite float, or None for blanks/NaN/non-numbers."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value) if math.isfinite(value) else None


# ---------------------------------------------------------------------------
# Yearly averages
# ---------------------------------------------------------------------------
def month_columns_by_year(columns):
    by_year = defaultdict(list)
    for col in columns:
        match = MONTH_COLUMN.match(col)
        if match:
            by_year[int(match.group(1))].append(col)
    return dict(by_year)


def yearly_averages(props, months_by_year):
    """
    Average rent per year, using whichever months have data in that year.

    A year is the mean of its available months, so one month is enough. Decision:
    we do not adjust for seasonality, and a partial year (such as 2026, which has
    Jan to Aug) is averaged over only the months that exist. Because of that, a
    partial year compared with a full one is not a like-for-like comparison.

    Returns {year: average or None}. Only real data appears here; filling is done
    separately in value_for_year().
    """
    averages = {}
    for year, cols in months_by_year.items():
        values = [v for v in (_num(props.get(c)) for c in cols) if v is not None]
        averages[year] = fmean(values) if values else None
    return averages


def value_for_year(yearly, year, max_fill=MAX_FILL_YEARS):
    """
    The average for `year`. If that year has no data, copy from the closest
    earlier year with data (at most `max_fill` years back).
    Returns (value, source_year), or (None, None) if nothing is available.
    """
    for back in range(max_fill + 1):
        value = yearly.get(year - back)
        if value is not None:
            return value, year - back
    return None, None


# ---------------------------------------------------------------------------
# Rent change methods. Each takes (yearly, latest_year) and returns a dict with
# change_usd, change_pct and baseline_year (the year the comparison starts from),
# or None when there is not enough data.
# ---------------------------------------------------------------------------
def latest_year_change(yearly, latest_year):
    """Change from the previous year to the latest year (for example 2025 to 2026)."""
    current, current_src = value_for_year(yearly, latest_year)
    baseline, baseline_src = value_for_year(yearly, latest_year - 1)
    if current is None or baseline is None or baseline <= 0:
        return None
    # A copied (filled) year must not make the change look like zero:
    # require the baseline to come from a strictly earlier year than the current value.
    if baseline_src >= current_src:
        return None
    return {
        "change_usd": current - baseline,
        "change_pct": (current / baseline - 1) * 100,
        "baseline_year": baseline_src,
    }


VELOCITY_YEARS = 5


def average_annual_change(yearly, latest_year, years=VELOCITY_YEARS):
    """
    "Rent increase velocity": the average of the year-over-year changes across the
    last `years` year pairs, using only pairs where both years have real data.
    """
    usd, pct, used = [], [], []
    for year in range(latest_year - years + 1, latest_year + 1):
        current, previous = yearly.get(year), yearly.get(year - 1)
        if current is None or previous is None or previous <= 0:
            continue
        usd.append(current - previous)
        pct.append((current / previous - 1) * 100)
        used.append(year - 1)
    if not usd:
        return None
    return {
        "change_usd": fmean(usd),
        "change_pct": fmean(pct),
        "baseline_year": min(used),
    }


def label_latest_year(latest_year):
    return f"{latest_year - 1} to {latest_year}"


def label_average_annual(latest_year, years=VELOCITY_YEARS):
    return f"avg. per year, {latest_year - years} to {latest_year}"


# The baseline year each method normally compares against. The front end uses it to
# add "compared with 20XX" to a tooltip when a ZIP had to use a different year.
def expected_baseline_latest_year(latest_year):
    return latest_year - 1


def expected_baseline_average_annual(latest_year, years=VELOCITY_YEARS):
    return latest_year - years


# Switch between the two ideas by changing which line is active.
# Option A (active): change from last year to this year.
CHANGE_METHOD = (latest_year_change, label_latest_year, expected_baseline_latest_year)
# Option B (velocity mockup): average yearly change over the last few years.
# Uncomment this line and comment out Option A to try it.
# CHANGE_METHOD = (average_annual_change, label_average_annual, expected_baseline_average_annual)


# ---------------------------------------------------------------------------
# Geometry
# ---------------------------------------------------------------------------
def _round_ring(ring):
    out = []
    for lon, lat, *_ in ring:
        point = [round(lon, COORD_DECIMALS), round(lat, COORD_DECIMALS)]
        if not out or point != out[-1]:  # rounding can create repeated points
            out.append(point)
    return out if len(out) >= 4 else None


def _round_polygon(rings):
    kept = [r for r in (_round_ring(ring) for ring in rings) if r]
    # the first ring is the outer boundary, so if it was dropped there is no polygon
    if not kept or _round_ring(rings[0]) is None:
        return None
    return kept


def slim_geometry(geometry):
    if geometry["type"] == "Polygon":
        rings = _round_polygon(geometry["coordinates"])
        return {"type": "Polygon", "coordinates": rings} if rings else None
    if geometry["type"] == "MultiPolygon":
        polys = [
            p for p in (_round_polygon(poly) for poly in geometry["coordinates"]) if p
        ]
        return {"type": "MultiPolygon", "coordinates": polys} if polys else None
    return None


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def build_slim_geojson(source):
    """`source` is a path to the full GeoJSON, or an already loaded dict."""
    if not isinstance(source, dict):
        source = json.loads(Path(source).read_text(encoding="utf-8"))

    features = source["features"]
    months_by_year = month_columns_by_year(features[0]["properties"].keys())

    # per-ZIP yearly averages
    yearly_by_index = [
        yearly_averages(f["properties"], months_by_year) for f in features
    ]

    # the latest year that any ZIP has data for
    latest_year = max(
        year
        for yearly in yearly_by_index
        for year, v in yearly.items()
        if v is not None
    )
    change_method, change_label, expected_baseline = CHANGE_METHOD

    slim_features = []
    for feature, yearly in zip(features, yearly_by_index):
        props = feature["properties"]
        geometry = slim_geometry(feature["geometry"])
        if geometry is None:
            continue

        rent, _ = value_for_year(yearly, latest_year)
        change = change_method(yearly, latest_year)

        slim = {
            "ZIP": str(props["ZIP"]),
            "City": props.get("City"),
            "CountyName": props.get("CountyName"),
            "rent": None if rent is None else round(rent),
            "change_usd": None if change is None else round(change["change_usd"], 1),
            "change_pct": None if change is None else round(change["change_pct"], 2),
            "baseline_year": None if change is None else change["baseline_year"],
        }
        for field in AMENITY_FIELDS:
            value = _num(props.get(field))
            slim[field] = None if value is None else round(value, 2)

        slim_features.append(
            {"type": "Feature", "properties": slim, "geometry": geometry}
        )

    return {
        "type": "FeatureCollection",
        "meta": {
            "latest_year": latest_year,
            "change_label": change_label(latest_year),
            "expected_baseline_year": expected_baseline(latest_year),
        },
        "features": slim_features,
    }


def dumps(geojson):
    return json.dumps(geojson, separators=(",", ":"), allow_nan=False)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python data_prep.py <full.geojson> <slim.geojson>")
    out = build_slim_geojson(sys.argv[1])
    Path(sys.argv[2]).parent.mkdir(parents=True, exist_ok=True)
    Path(sys.argv[2]).write_text(dumps(out), encoding="utf-8")
    print(f"wrote {len(out['features'])} features to {sys.argv[2]}")
