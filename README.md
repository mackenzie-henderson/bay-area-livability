# The Neighborhood Tradeoff — final redesign

UC Berkeley DATA 209 · Bay Area Livability Explorer

A static website for exploring rental prices and category-specific amenity densities, filtering ZIP codes and comparing up to three neighborhoods. Adapted from the original integrated dashboard and Eve's updated D3/OSM map; Molly's historical visualization is reworked as selected-ZIP monthly rent history.

## Preview locally

From this folder run `python3 -m http.server 8000` and open http://localhost:8000. Do not open index.html using file://. D3 v7, d3-tile v1 and OpenStreetMap tiles require internet access. If tiles fail, ZIP outlines and data should remain available.

## Deploy separately

Create a `final-redesign` branch from main. Copy index.html, app.js, style.css, README.md and data/neighborhoods.json to their matching paths at the repository root. Existing raw data files can remain. Use Vercel static/Other settings, no build command; do not copy the Flask-specific vercel.json, app.py or templates from the map branch. Commit and verify the new preview deployment points to the correct commit before merging. This package does not change GitHub or Vercel automatically.

## Data

The included compact GeoJSON joins all 214 ZIP geometries from Eve's zips.json with the six density and count fields and 13 monthly observations from the original main CSV. Current rent is August 2026 ZORI, not the average of 2026 observations. Change is August 2026 minus August 2025, with percentage calculated against August 2025. 176 ZIPs have both endpoints; 38 have missing change. Missing values remain null. Category thresholds are fixed full-dataset quantiles; percentile ranks use the inclusive empirical CDF. Ties can mean more than the nominal 25% or 50% meet a threshold. Amenity descriptions are based on field names; exact source tags need team confirmation. Density is not walking access or quality. No causal claims or weighted livability score.

## Preview acceptance checks

- Dismiss the first-visit tour; use Quick tour to replay it.
- Verify the map fits the Bay Area, displays tiles, and zooms, pans and resets.
- Switch rent, change, amenity and matches overlays; verify missing-data and zero legend.
- Filter maximum rent, county, city/ZIP and multiple amenity categories; verify result counts and faded map areas.
- Sort the results and move between pages. Add geographically distant ZIPs from the map and table; verify selection persists when filtering.
- Compare three ZIPs; check consistent marker colors, bars, count/density labels and monthly history. Remove and replace a ZIP; verify the three-ZIP limit.
- Check mobile layout, keyboard controls, tour and empty results.

Validation performed during package creation: JavaScript syntax check; valid JSON; all 214 ZIPs joined; 214 current rent observations and six amenity metrics; 176 year-over-year changes. Full interactive browser validation was blocked in the build environment and remains necessary before production deployment.
