const statusEl = document.getElementById("load-status");

const mapEl = document.getElementById("map");
const themeEl = document.getElementById("theme-select");
const opacityEl = document.getElementById("opacity-range");
const opacityOut = document.getElementById("opacity-output");
const searchForm = document.getElementById("zip-search");
const zipInput = document.getElementById("zip-input");
const zipStatus = document.getElementById("zip-status");
const tooltipEl = document.getElementById("tooltip");

async function loadText(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}. Upload the actual file to the data/ folder.`);
    return response.text();
}
async function loadCSV(path) { return d3.csvParse(await loadText(path), d3.autoType); }
async function loadJSON(path) { return JSON.parse(await loadText(path)); }

function buildMapSvg() {
    const svg = d3.create("svg").attr("viewBox", [0, 0, width, height]);

    const projection = d3.geoMercator().fitExtent(
        [[margin.left, margin.top], [width - margin.right, height - margin.bottom]],
        bay_area_geojson
    );
    const render = d3.geoPath(projection);

    // world width in px and pixel position of lon/lat (0,0), at zoom = identity
    const worldK = projection.scale() * 2 * Math.PI;
    const [tx, ty] = projection.translate();

    const tile = d3.tile()
        .extent([[0, 0], [width, height]])
        .tileSize(256); // OSM tiles are 256px

    const tileUrl = (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

    // Render map tiles below the ZIP borders
    const tileLayer = svg.append("g").attr("pointer-events", "none");
    let image = tileLayer.selectAll("image");

    const g = svg.append("g");

    const path = g.selectAll("path")
        .data(bay_area_geojson.features)
        .join("path")
        .attr("class", "county")
        .attr("d", render)
        .attr("fill", d => {
            const r = rentByZip.get(String(d.properties.ZIP));
            return r ? color(r.RentIncrease) : "#00000000";
        })
        .attr("fill-opacity", r.overlayOpacity); // let the tiles show through

    path.append("title")
        .text(d => {
            const r = rentByZip.get(String(d.properties.ZIP));
            return r
                ? `${d.properties.ZIP} ${d.properties.City}\n+$${Math.round(r.RentIncrease)}/mo`
                : `${d.properties.ZIP} ${d.properties.City}\nno data`;
        });

    svg.append("text")
        .attr("x", width - 6).attr("y", height - 6)
        .attr("text-anchor", "end")
        .attr("font-size", 12)
        .attr("fill", "#333")
        .text("© OpenStreetMap contributors");

    function zoomed(transform) {
        // compose the zoom transform with the projection to get a world-pixel transform for d3-tile
        const tiles = tile({
            k: transform.k * worldK,
            x: transform.x + transform.k * tx,
            y: transform.y + transform.k * ty
        });

        image = image.data(tiles, d => d).join("image")
            .attr("class", "maptiles")
            .attr("xlink:href", d => tileUrl(...d))
            .attr("x", ([x]) => (x + tiles.translate[0]) * tiles.scale)
            .attr("y", ([, y]) => (y + tiles.translate[1]) * tiles.scale)
            .attr("width", tiles.scale)
            .attr("height", tiles.scale);

        g.attr("transform", transform);
    }

    const zoom = d3.zoom()
        .scaleExtent([1, 10])
        .translateExtent(mapDragExtent)
        .on("zoom", ({ transform }) => zoomed(transform));

    svg.call(zoom);
    zoomed(d3.zoomIdentity);   // draw the initial tiles

    return svg.node();
}

// Use the container's size instead of Observable's `width`/`height`
const width = mapEl.clientWidth;
const height = mapEl.clientHeight;

// TODO: load data and build the map, e.g.
// const [geojson, rows] = await Promise.all([
//   d3.json("/static/data/bay_area_livability_by_zip.geojson"),
//   d3.csv("/static/data/bay_area_livability_by_zip_with_rough_coords_1.csv", d3.autoType),
// ]);
// mapEl.append(svg.node());

// --- Color theme ---
themeEl.addEventListener("change", () => {
    const interpolator = d3["interpolate" + themeEl.value];
    // TODO: color.interpolator(interpolator) then re-fill the paths + redraw legend
    // (for the reversed red-blue theme: t => d3.interpolateRdYlBu(1 - t))
});

// --- Opacity ---
opacityEl.addEventListener("input", () => {
    opacityOut.textContent = Math.round(opacityEl.value * 100) + "%";
    // TODO: d3.selectAll(".county").attr("fill-opacity", opacityEl.value);
});

// --- ZIP search ---
searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const zip = zipInput.value.trim();

    if (!/^\d{5}$/.test(zip)) {
        showStatus("Enter a 5-digit ZIP code.", true);
        return;
    }
    // TODO: find the feature with properties.ZIP === zip, then zoom to its bounds
    // (svg.transition().call(zoom.transform, ...)); if not found:
    // showStatus(`No data for ${zip}.`, true); else showStatus("", false);
});

function showStatus(message, isError) {
    zipStatus.textContent = message;
    zipStatus.classList.toggle("is-error", isError);
    zipInput.setAttribute("aria-invalid", String(isError));
}

// --- Tooltip helpers (call from path mouseenter/mousemove/mouseleave) ---
function showTooltip(html, event) {
    tooltipEl.innerHTML = html;
    tooltipEl.hidden = false;
    tooltipEl.style.left = event.clientX + 12 + "px";
    tooltipEl.style.top = event.clientY + 12 + "px";
}
function hideTooltip() { tooltipEl.hidden = true; }

try {
    statusEl.hidden = true;
} catch (error) {
    statusEl.textContent = `Dashboard could not load: ${error?.message || String(error)}`;
    statusEl.hidden = false;
    console.error(error);
}
