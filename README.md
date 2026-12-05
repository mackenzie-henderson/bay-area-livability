# The Neighborhood Tradeoff

**An interactive Bay Area livability explorer | UC Berkeley DATA 209**

**Live website:** https://bay-area-livability.vercel.app/

## Overview

How does the cost of renting relate to the amenities available in a neighborhood? **The Neighborhood Tradeoff** invites visitors to explore Bay Area ZIP codes and compare monthly rent, rent changes, and access to everyday amenities. Rather than showing four disconnected charts, the experience connects geography, neighborhood details, and comparisons in one interactive story.

This is an exploratory visualization, **not** a neighborhood recommendation engine. Associations in these data do not show that amenities cause rents to rise.

## Explore the visualization

1. **Explore the map.** Zoom or pan across the Bay Area. ZIP-code colors indicate the change in average monthly rent from **2022 to 2026**; change the **ZIP color intensity** slider to see the underlying OpenStreetMap labels.
2. **Focus your comparison.** Zooming the map updates the set of ZIP codes shown in the rent-versus-amenities scatterplot and regional summary statistics. You can also choose a county.
3. **Choose a neighborhood.** Click a ZIP on the map, click a point in the scatterplot, or enter a ZIP code in the search field. The neighborhood snapshot shows its current monthly rent, rent change, and relative access to six amenity categories: transit, groceries, food and drink, healthcare, education, and recreation.
4. **Put the price in context.** Use the scatterplot to compare monthly rent against amenities per square mile for ZIP codes in the current map view. The dotted line is a fitted linear trend, not a causal estimate.
5. **Explore rent history.** The supporting historical chart compares average monthly rent for ZIP codes in low-, medium-, and high-transit-density groups from **January 2024 through August 2026**. When a ZIP is selected, its history is shown alongside those groups.

Use **Clear selection** to remove the chosen ZIP, or **Reset map** to restore the full geographic view. Note that the map's 2022–2026 change period and the history chart's 2024–2026 window are different.

## How the views connect

- **Map navigation** changes the comparison group: ZIPs are included if their geographic centroid falls inside the visible map viewport.
- **County filtering** restricts the active ZIP codes.
- **ZIP selection** highlights one neighborhood across the map, profile, scatterplot, and rent-history chart.
- **Amenity profile bars** are percentile ranks across the full dataset, not measures of walkability, quality, or distance to individual destinations.
- **Transit categories** are thirds of eligible ZIP codes ranked by transit stops per square mile, defined using the full dataset. The categories remain fixed when the geographic comparison group changes.

Some ZIP codes or values may be missing, and the different source tables may cover different sets of ZIP codes.

## Project team

UC Berkeley School of Information — DATA 209

- Eve — ZIP-code geographic rent-change visualization and basemap
- Molly Jenkins — rent history grouped by transit access
- Mackenzie Henderson — rent-versus-amenities analysis, neighborhood amenity exploration, and integrated web experience

The interactive site combines and adapts these views for a shared usability-testing experience.

## Technology

- **D3.js** and **d3-tile** for charts, geographic interaction, and map tiles
- **OpenStreetMap** tiles for geographic context (© OpenStreetMap contributors)
- **HTML, CSS, and vanilla JavaScript** for the standalone interface
- **GitHub + Vercel** for source hosting and static-site deployment
- **Flask** for handling requests & backend processing

No Flask application, backend API, or JavaScript build step is required. The website loads public static datasets and the D3 libraries in the browser. An internet connection is required for the basemap and external JavaScript modules.

## Repository structure

```text
bay-area-livability/
├── README.md
├── app.js
├── app.py
├── data/
│   ├── bay_area_livability_by_zip.csv
│   ├── bay_area_livability_by_zip.geojson
│   └── bay_area_livability_by_zip_with_rough_coords.csv
├── requirements.txt
├── static/
│   ├── about9.jpg
│   ├── robots.txt
│   ├── src/
│   │   ├── dash.js
│   │   └── map.js
│   └── style/
│       ├── dash.css
│       └── map.css
├── templates/
│   └── index.html
└── vercel.json
```

## Run and deploy

### Local Development

**Install dependencies**

Open a terminal and navigate to the folder that contains your local copy of this repo.  Run the following command to install the necessary Python libraries:

**Mac**
```
pip3 install -r requirements.txt
```

**Windows**
```
py -m pip install -r requirements.txt
```

See the [pip documentation](https://pip.pypa.io/en/stable/cli/pip_install/) if you need more information about installing Python libraries with pip.

**Run your app locally**

In the folder where you cloned a copy of this repo, run the following command.  The --debug option will cause flask to automatically load any code changes you make.

```
flask --app app.py --debug run
```

**Point your browser to http://127.0.0.1:5000**

When running your app locally with the --debug flag, flask's built-in debugger will provide an interactive traceback in your browser.  You can also use an external debugger such as the one in your preferred IDE to troubleshoot your code.  See the flask [Debugging Application Errors](https://flask.palletsprojects.com/en/stable/debugging/) documentation for more information on debugging your flask app.

### Hosting your flask app on Vercel

Vercel provides a cloud platform that you can use to host your flask app for free (with generous limits on the hobby tier).

**How to deploy your flask app to Vercel**

1. Create a [Vercel](https://vercel.com) account. You can sign up with your GitHub account for easy integration.

2. From the Vercel dashboard, click **Add New...** → **Project**.

3. Select **Import Git Repository** and choose your fork of this flask template repository.
   - If you don't see your repository, click **Adjust GitHub App Permissions** to grant Vercel access to the repo.

4. Vercel will automatically detect the project settings from the `vercel.json` file. You don't need to change any settings.

5. Click **Deploy**. Vercel will build and deploy your application.

6. Once deployment completes, Vercel will provide you with a URL for your app (e.g., `https://your-project-name.vercel.app`).

#### Automatic Deployments

Every time you push changes to the main branch of your GitHub repository, Vercel will automatically rebuild and deploy your app. You can also create preview deployments by pushing to other branches or creating pull requests.

#### Custom Domains

You can add a custom domain to your Vercel project from the project settings. See Vercel's [Custom Domains documentation](https://vercel.com/docs/concepts/projects/domains) for more information.

### Troubleshooting

- **Map tiles absent:** Verify connectivity to OpenStreetMap; the other charts can still use the loaded data.
- **Blank dashboard:** Open browser developer tools to inspect module-loading and JavaScript errors; verify that all three files are readable URLs.
- **Old changes still showing:** Confirm the newest GitHub commit completed its Vercel deployment, then hard-refresh the page.
- For Vercel issues:
    - Check the **Deployments** tab in your Vercel project dashboard to view build logs and identify any errors.
    - See Vercel's [Python documentation](https://vercel.com/docs/functions/runtimes/python) for more details on Python runtime support.
    - Visit Vercel's [Support page](https://vercel.com/support) if you need additional help.

**Important Notes**

- Vercel's free hobby tier includes generous limits for personal projects and learning.
- The `vercel.json` file in this repo configures the Python runtime and routing for Flask.
- Static files in the `static/` folder are served automatically.

## Data and interpretation

The visualization uses the team's Bay Area livability ZIP-code data, including Zillow-derived rental measures and amenity densities. The map uses rent-change fields in the supplementary coordinates dataset; the neighborhood snapshot and scatterplot use `Current_ZORI` and `Amenities_Per_Sq_Mile` from the main CSV. For historical averages, only valid monthly rent values are included. Different measures and time windows should not be treated as interchangeable.

The map and charts are descriptive and do not account for every factor affecting housing prices. ZIP-code boundaries and aggregated amenity densities are approximations of neighborhood conditions, not individual rental listings or walking-access estimates.

---

*UC Berkeley School of Information · DATA 209 · Bay Area Livability Explorer*
