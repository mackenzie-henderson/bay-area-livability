// Bay Area rent change map: OSM tiles + ZIP choropleth with zoom/pan.
// Requires d3 v7 and d3-tile v1 (loaded in templates/index.html).

(async function () {
  // ---------- Config ----------
  // Slim GeoJSON built ahead of time by data_prep.py (see the build command in that file).
  // It is served as a static file so it never passes through a Vercel function.
  const GEOJSON_URL = "/static/data/zips.json";
  const margin = { left: 50, right: 20, top: 40, bottom: 50 };

  // Color themes (keys match the <option value> entries in index.html)
  const COLOR_SCHEMES = {
    RdYlGn: d3.interpolateRdYlGn,   // Green-Yellow-Red
    PiYG: d3.interpolatePiYG,     // Green-Pink
    PuOr: d3.interpolatePuOr,     // Orange-Purple
  };

  const DEFAULT_SCHEME = "RdYlGn";
  const schemeFor = (key) => COLOR_SCHEMES[key] ?? COLOR_SCHEMES[DEFAULT_SCHEME];

  // ---------- DOM ----------
  const mapEl = document.getElementById("map-root");
  const loadStatus = document.getElementById("load-status");
  const overlayEl = document.getElementById("overlay-select");
  const amenityBox = document.getElementById("amenity-options");
  const amenityChecks = amenityBox.querySelectorAll('input[type="checkbox"]');
  const legendTitleEl = document.getElementById("legend-title");
  const themeEl = document.getElementById("theme-select");
  const opacityEl = document.getElementById("opacity-range");
  const opacityOut = document.getElementById("opacity-output");
  const searchForm = document.getElementById("zip-search");
  const zipInput = document.getElementById("zip-input");
  const zipStatus = document.getElementById("zip-status");
  const zipOptions = document.getElementById("zip-options");
  const legendEl = document.getElementById("legend-scale");

  // Observable's `width`/`height` -> the map container's size
  const width = mapEl.clientWidth;
  const height = mapEl.clientHeight;

  // Current control values (replaces the Observable `r` form)
  const settings = {
    overlayOpacity: +opacityEl.value,
    colorScheme: schemeFor(themeEl.value),
  };

  // ---------- Data ----------
  let bay_area_geojson;
  try {
    bay_area_geojson = await d3.json(GEOJSON_URL);
  } catch (err) {
    console.error(err);
    loadStatus.textContent = "The map data couldn't be loaded. Refresh the page to try again.";
    return;
  }
  const features = bay_area_geojson.features;
  const meta = bay_area_geojson.meta;   // { latest_year, change_label, expected_baseline_year }

  // ---------- Overlays ----------
  // Each overlay says how to read a value from a ZIP's properties, how to show it,
  // where the middle of the diverging color scale sits, and which end of the color
  // theme high values get (highIsStart: high values take the first color of the theme,
  // which is the red/pink/orange end in all three themes).
  const money = d3.format("$,.0f");
  const signedMoney = d3.format("+$,.0f");
  const signedPct = v => d3.format("+.1f")(v) + "%";
  const density = v => d3.format(",.1f")(v) + " per sq mi";

  const selectedAmenityFields = () =>
    [...amenityChecks].filter(c => c.checked).map(c => c.value);

  // "compared with 2024" when a ZIP had to use a different baseline year than usual
  const baselineNote = p =>
    p.baseline_year != null && p.baseline_year !== meta.expected_baseline_year
      ? ` (compared with ${p.baseline_year})`
      : "";

  const OVERLAYS = [
    {
      key: "rent",
      menuLabel: () => `Average rent, ${meta.latest_year}`,
      title: () => `Average monthly rent, ${meta.latest_year}`,
      value: p => p.rent,
      format: money,
      center: values => d3.mean(values),          // centered on the average across ZIP codes
      centerLabel: "the average across ZIP codes",
      highIsStart: true,
    },
    {
      key: "change_usd",
      menuLabel: () => `Rent change, ${meta.change_label} ($)`,
      title: () => `Rent change, ${meta.change_label} ($ per month)`,
      value: p => p.change_usd,
      format: signedMoney,
      center: () => 0,
      centerLabel: "no change",
      highIsStart: true,
      note: baselineNote,
    },
    {
      key: "change_pct",
      menuLabel: () => `Rent change, ${meta.change_label} (%)`,
      title: () => `Rent change, ${meta.change_label} (%)`,
      value: p => p.change_pct,
      format: signedPct,
      center: () => 0,
      centerLabel: "no change",
      highIsStart: true,
      note: baselineNote,
    },
    {
      key: "amenities",
      menuLabel: () => "Amenities per square mile",
      title: () => {
        const n = selectedAmenityFields().length;
        return n === amenityChecks.length
          ? "Amenities per square mile"
          : `Amenities per square mile (${n} of ${amenityChecks.length} types)`;
      },
      // sum of the checked amenity types
      value: p => {
        const fields = selectedAmenityFields();
        const values = fields.map(f => p[f]).filter(Number.isFinite);
        return values.length ? d3.sum(values) : null;
      },
      format: density,
      center: values => d3.median(values),        // amenity density is very skewed, so use the median
      centerLabel: "the median ZIP code",
      highIsStart: false,                         // more amenities = the green end
    },
  ];

  let overlay = OVERLAYS[0];                       // starts on 2026 rent
  let color = null;                                // current color scale (null = no data)
  let scaleInfo = null;                            // { lo, center, hi } for the legend

  function buildColor() {
    const values = features.map(f => overlay.value(f.properties)).filter(Number.isFinite);
    if (!values.length) return null;

    const center = overlay.center(values);
    // make sure the center sits inside the range so the domain stays in order
    const lo = Math.min(d3.min(values), center);
    const hi = Math.max(d3.max(values), center);
    scaleInfo = { lo, center, hi };

    const domain = overlay.highIsStart ? [hi, center, lo] : [lo, center, hi];
    return d3.scaleDivergingSqrt(domain, settings.colorScheme).clamp(true);
  }

  function fillFor(d) {
    const v = overlay.value(d.properties);
    return color && Number.isFinite(v) ? color(v) : "#00000000";   // no data = no fill
  }

  function tooltipFor(d) {
    const p = d.properties;
    const v = overlay.value(p);
    const head = `${p.ZIP} ${p.City}`;
    if (!Number.isFinite(v)) return `${head}\nno data`;
    return `${head}\n${overlay.format(v)}${overlay.note ? overlay.note(p) : ""}`;
  }

  // Fill the overlay dropdown
  d3.select(overlayEl).selectAll("option")
    .data(OVERLAYS)
    .join("option")
    .attr("value", d => d.key)
    .text(d => d.menuLabel());

  color = buildColor();

  // Autocomplete list for the search box
  zipOptions.replaceChildren(
    ...bay_area_geojson.features
      .map(f => String(f.properties.ZIP))
      .sort()
      .map(zip => Object.assign(document.createElement("option"), { value: zip }))
  );

  // ---------- Map ----------
  const svg = d3.create("svg").attr("viewBox", [0, 0, width, height]);

  const projection = d3.geoMercator().fitExtent(
    [[margin.left, margin.top], [width - margin.right, height - margin.bottom]],
    bay_area_geojson
  );
  const render = d3.geoPath(projection);

  // world width in px and pixel position of lon/lat (0,0), at zoom = identity
  const worldK = projection.scale() * 2 * Math.PI;
  const [tx, ty] = projection.translate();

  // Request tiles slightly beyond the viewport so panning rarely reveals blank edges
  const TILE_PAD = 128;
  const tile = d3.tile()
    .extent([[-TILE_PAD, -TILE_PAD], [width + TILE_PAD, height + TILE_PAD]])
    .tileSize(256);   // OSM tiles are 256px

  const tileUrl = (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

  // Render map tiles below the ZIP borders
  // One <g> per tile zoom level. Tiles are positioned once, in the same coordinate
  // space as the ZIP shapes, and each level's <g> gets the zoom transform. So tiles
  // are never repositioned on zoom/pan, and the previous level's (blurry, scaled)
  // tiles stay visible until the new level has finished loading.
  const tileLayer = svg.append("g").attr("pointer-events", "none");
  const levels = new Map();   // z -> <g> selection
  let currentZ = null;

  const g = svg.append("g");

  const path = g.selectAll("path")
    .data(bay_area_geojson.features)
    .join("path")
    .attr("class", "county")
    .attr("d", render)
    .attr("fill", fillFor)
    .attr("fill-opacity", settings.overlayOpacity);   // let the tiles show through

  path.append("title").text(tooltipFor);

  function levelGroup(z) {
    if (!levels.has(z)) levels.set(z, tileLayer.append("g").attr("data-z", z));
    return levels.get(z);
  }

  // Once every visible tile at the current level has loaded, drop the other levels
  function pruneLevels() {
    const level = levels.get(currentZ);
    if (!level) return;
    const ready = level.selectAll("image").nodes().every(n => n.__loaded || !n.__visible);
    if (!ready) return;
    setTimeout(() => {   // wait for the fade-in to finish
      for (const [z, lg] of levels) {
        if (z !== currentZ) { lg.remove(); levels.delete(z); }
      }
    }, 250);
  }

  function zoomed(transform) {
    // compose the zoom transform with the projection to get a world-pixel transform for d3-tile
    const tiles = tile({
      k: transform.k * worldK,
      x: transform.x + transform.k * tx,
      y: transform.y + transform.k * ty,
    });

    const z = tiles[0][2];
    const size = worldK / 2 ** z;               // tile size in zoom-identity pixels
    const originX = tx - worldK / 2;            // world's top-left corner at identity zoom
    const originY = ty - worldK / 2;
    const key = d => d.join(",");
    const visible = new Set(tiles.map(key));

    const level = levelGroup(z);
    currentZ = z;
    level.raise();                              // newest level on top

    // Only add tiles; tiles that scroll out of view stay, acting as a cache
    level.selectAll("image")
      .data(tiles, key)
      .enter().append("image")
      .attr("class", "maptiles")
      .attr("x", ([x]) => originX + x * size)
      .attr("y", ([, y]) => originY + y * size)
      .attr("width", size)
      .attr("height", size)
      .style("opacity", 0)
      .style("transition", "opacity 200ms")
      .on("load", function () {
        this.__loaded = true;
        this.style.opacity = 1;
        pruneLevels();
      })
      .on("error", function () {   // don't let one failed tile keep old levels around forever
        this.__loaded = true;
        pruneLevels();
      })
      .attr("xlink:href", d => tileUrl(...d));

    level.selectAll("image").each(function (d) { this.__visible = visible.has(key(d)); });

    // Every tile level moves with the shapes
    tileLayer.selectAll("g").attr("transform", transform);
    g.attr("transform", transform);

    pruneLevels();
  }

  // Placeholder: you didn't include mapDragExtent, so this allows panning
  // a quarter of the viewport past each edge. Replace with your own extent.
  const mapDragExtent = [[-0.25 * width, -0.25 * height], [1.25 * width, 1.25 * height]];

  const zoom = d3.zoom()
    .scaleExtent([1, 10])
    .translateExtent(mapDragExtent)
    .on("zoom", ({ transform }) => zoomed(transform));

  svg.call(zoom);
  zoomed(d3.zoomIdentity);   // draw the initial tiles

  mapEl.replaceChildren(svg.node());
  loadStatus.remove();   // map is ready, so drop the loading message

  // ---------- Legend ----------
  function drawLegend() {
    legendTitleEl.textContent = overlay.title();

    if (!color) {
      legendEl.innerHTML = `<p class="legend-note">No data for this overlay.</p>`;
      return;
    }

    const { lo, center, hi } = scaleInfo;
    const span = hi - lo || 1;
    const pos = v => ((v - lo) / span) * 100;
    const stops = d3.range(0, 1.0001, 1 / 24).map(t => color(lo + span * t));

    legendEl.innerHTML = `
      <div class="legend-bar" style="background: linear-gradient(to right, ${stops.join(",")})"></div>
      <div class="legend-ticks">
        <span style="left:0">${overlay.format(lo)}</span>
        <span style="left:100%">${overlay.format(hi)}</span>
      </div>`;
  }
  drawLegend();

  // ---------- Controls ----------
  // Recompute colors, fills, tooltips and legend for the current overlay
  function refreshOverlay() {
    color = buildColor();
    path.attr("fill", fillFor);
    path.select("title").text(tooltipFor);
    drawLegend();
  }

  // Overlay choice
  overlayEl.addEventListener("change", () => {
    overlay = OVERLAYS.find(o => o.key === overlayEl.value) ?? OVERLAYS[0];
    amenityBox.hidden = overlay.key !== "amenities";
    refreshOverlay();
  });

  // Amenity types (only visible for the amenities overlay)
  amenityChecks.forEach(box => box.addEventListener("change", () => {
    if (!selectedAmenityFields().length) {   // keep at least one type selected
      box.checked = true;
      return;
    }
    refreshOverlay();
  }));

  // Color theme
  themeEl.addEventListener("change", () => {
    settings.colorScheme = schemeFor(themeEl.value);
    if (color) color.interpolator(settings.colorScheme);
    path.attr("fill", fillFor);
    drawLegend();
  });

  // Opacity
  opacityEl.addEventListener("input", () => {
    settings.overlayOpacity = +opacityEl.value;
    opacityOut.textContent = Math.round(opacityEl.value * 100) + "%";
    path.attr("fill-opacity", settings.overlayOpacity);
  });

  // ZIP search: zoom to the matching shape
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const zip = zipInput.value.trim();

    if (!/^\d{5}$/.test(zip)) return showStatus("Enter a 5-digit ZIP code.", true);

    const feature = bay_area_geojson.features.find(f => String(f.properties.ZIP) === zip);
    if (!feature) return showStatus(`ZIP code ${zip} isn't on this map.`, true);

    const [[x0, y0], [x1, y1]] = render.bounds(feature);
    const k = Math.min(10, 0.7 / Math.max((x1 - x0) / width, (y1 - y0) / height));
    const transform = d3.zoomIdentity
      .translate(width / 2, height / 2)
      .scale(k)
      .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);

    path.classed("county-selected", d => d === feature);
    feature && path.filter(d => d === feature).raise();
    svg.transition().duration(750).call(zoom.transform, transform);

    showStatus(
      Number.isFinite(overlay.value(feature.properties))
        ? ""
        : `Showing ${zip}. There is no data for this ZIP in the selected overlay.`,
      false
    );
  });

  function showStatus(message, isError) {
    zipStatus.textContent = message;
    zipStatus.classList.toggle("is-error", isError);
    zipInput.setAttribute("aria-invalid", String(isError));
  }
})();