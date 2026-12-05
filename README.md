# The Neighborhood Tradeoff

**An interactive Bay Area livability explorer | UC Berkeley DATA 209**

**Live website:** https://bay-area-livability.vercel.app/

## Overview

The Neighborhood Tradeoff helps renters explore Bay Area neighborhoods based on their budget and the amenities that matter to them. The website brings together rental prices, recent rent trends, and everyday amenities across 214 ZIP codes.

## Explore the website

- **Explore the map:** Switch between current rent, rent changes, and amenity categories.
- **Customize your search:** Filter by rental budget, location, rent trends, and amenity preferences.
- **Find neighborhoods:** Search and sort the results table to identify ZIP codes that meet your criteria.
- **Compare neighborhoods:** Select up to three ZIP codes to compare rental prices, amenity densities, and monthly rent trends.
- **Take a quick tour:** Follow the interactive walkthrough to learn how to use the website.

## Data and methodology

Rental prices are based on the Zillow Observed Rent Index (ZORI). Current rent reflects August 2026, and year-over-year changes compare August 2025 with August 2026. Monthly rent trends cover August 2025 through August 2026. Rent change is unavailable for 38 ZIP codes with missing historical observations.

The six amenity categories are transit, groceries, food and drink, healthcare, education, and recreation. Amenity densities represent counts per square mile. Relative availability is measured against the full set of Bay Area ZIP codes in the dataset. These measures do not directly capture walking distance, service quality, or individual accessibility.

The website is exploratory and does not establish causal relationships or recommend specific neighborhoods.

## Project team

UC Berkeley School of Information — DATA 209

- Eve — geographic visualization and interactive map
- Molly Jenkins — historical rental trends
- Mackenzie Henderson — amenity exploration, neighborhood comparison, and integrated website

## Technology

Built with HTML, CSS, JavaScript, D3.js, and OpenStreetMap. The site is hosted on Vercel and deployed through GitHub. No backend or build step is required.

Basemap © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
