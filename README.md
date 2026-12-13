# World0

**What if companies were countries?**

[Explore World0](https://abhijitdalal26.github.io/world0/) · [How the map works](#how-the-map-works) · [Run locally](#run-locally)

World0 (pronounced *World Zero*) turns more than 400 companies into a 3D archipelago. Visit Apple's ring-shaped campus, watch a launch at SpaceX or follow a chip from a manufacturer to a customer. Switch the map from valuation to workforce and see which islands grow.

[![World0's technology islands, including Apple, NVIDIA, Samsung, Alphabet and Microsoft](docs/world0.png)](https://abhijitdalal26.github.io/world0/)

## Try a first trip

1. Press `/` and search for **ASML**. Open **Products & activities** and choose **YieldStar 500** to see how chipmakers check wafer alignment.
2. Search for **Powerwall** to visit Tesla's energy business. Use **More** on the company overview to read about its other work.
3. Open **Supply chains** and choose a route. The source link explains the relationship behind it.
4. Choose **Compare** to put two companies side by side. Use the minimap to return to the world view.

## How the map works

World0 groups companies by sector. The default campus view blends valuation, employee count and revenue, then adjusts for the type of work. A factory and a software office have different space requirements. The resulting islands are illustrations. Their areas do not represent acreage, and the tiny workers do not represent department headcounts.

The app uses React, TypeScript, Three.js and Vite. Python prepares a static snapshot, so exploring the published map requires only a browser.

## Run locally

After building the project, open [Islescope](http://localhost:4173). Use Ctrl+C in the server terminal to stop. The production server binds only to the local machine. It attempts a data refresh on startup and every hour while running. The page checks for a changed snapshot every minute.

To install on a new computer, use Node.js 22.12+ and Python 3.11+ and run these commands.

```sh
npm ci
python -m pip install -r requirements.txt
npm run build
npm start
```

Use `npm run dev` for frontend editing. This Vite-only mode reads the saved snapshot. Use `npm run refresh` for a manual data refresh. Run `npm test` for the geometry and catalogue checks and `python -m unittest discover -s tests` for the failed refresh test.

## Controls and map details

Zoom in to reveal campus workers without opening an island. At close range, the nearest campus shows up to three employee names on desktop or two on phones. Select a name or a ring beneath a worker to read the profile. These are generic figures with profile shortcuts. The map does not track anyone’s location or activity.

Open the floating menu for Companies, Supply chains, Compare, the map guide and the data date. Choose **Immersive mode** to hide labels and panels while you pan and zoom. Use the eye button or press Escape to restore controls.

- Start in Technology. Choose a sector or World view to travel. Search with / and select a company, brand or product. Arrow keys pan the focused map. Shift-drag rotates it.
- Campus is the default. Its area score blends ratios raised to 0.8 for valuation relative to $1T (50%), employee count relative to 180,000 (25%) and revenue relative to $300B (25%). The valuation term substitutes for each missing input. Apply a land factor of 1, 1.3, 1.8 or 2.5 according to activity in `src/campus.ts`. These choices model space needs and are not measurements. Ranking, search and hover use valuation on this layer.
- Revenue, Employees and Valuation each use one uncompressed measure. Each polygon is normalized by the shoelace formula. Sizes are comparable within the same layer and camera zoom. Use Compare for precise numbers. Small companies can be found through Companies.
- Open a country, then choose a campus landmark or workplace. Select the compass for zoom and rotation controls. The minimap tracks the camera. Cities, staff, routes and workplaces are illustrative. Department names can represent products, subsidiaries or typical business functions. None of these illustrations discloses real work locations or departmental headcounts.
- Supply chains displays one connection at a time. Sea paths route around islands. Air paths arc directly between companies. Either vehicle is an illustration of direction. Select a relationship to follow it and read the source. Lines represent documented supply, service and technology partnerships. They are not live freight positions or contractual volumes.

## Product catalog and atmosphere

Use the global search or the Products & activities drawer. Zoom into a campus to see the facilities along its streets. Hover over a facility to identify it or tap to focus the camera. Try Claude Code at Anthropic or the maintenance depot at KEPCO. Zoom out, press Escape or use the back button to return to the island. Product previews share a waterfront display pier. The buildings and their locations are illustrative. Pale shallows group companies by sector in the world view. Add any number of names per company ID in `scripts/products.json`. Update `scripts/product-sources.json` when a reference is available. `python scripts/refresh.py --cached` rebuilds the local snapshot. Product lists are manually selected, include brands, services and projects, and are not inventories of currently sold SKUs. Company references provide context, not item-by-item validation. Model families and software screens are illustrative.

The sun button controls the 20-minute lighting cycle and individual presets. New sessions start in daylight. The satellite fades in above a camera span of 115, outside inspections and overhead mode.

## Island activity

Find SpaceX or Blue Origin and select Launch pad, then Start launch. The countdown and flight are replayable visual illustrations. Ambient scenes include delivery vehicles, conveyors, wind turbines, and cloud cooling systems. Reduced motion freezes ambient activity. Launch playback is always opt-in.

## Publishing

[GitHub Actions](https://github.com/abhijitdalal26/world0/actions/workflows/pages.yml) tests and publishes `dist/` to GitHub Pages on pushes to `main`. Push builds use the committed snapshot. A daily run scheduled for 05:23 UTC and manual workflow runs fetch fresh public metrics before building. If a refresh or test fails, the prior deployment stays online. Check the map's data date for snapshot freshness. Product descriptions and private estimates are curated separately.

For a static copy, run `npm run build` followed by `python scripts/package_static.py`. Serve the contents of `output/World0-static.zip` over HTTP. Relative asset paths support deployment under a project URL.

## Data and limits

The selected universe includes listed groups screened for $100B market cap, $50B trailing sales or 200,000 employees, plus selected regional and industry leaders. It omits some duplicates, controlled businesses and outliers. Screen membership and company identities are curated. No totals should be interpreted as an entire economy. A corporate revenue dollar is different from a dollar of GDP.

- [CompaniesMarketCap](https://companiesmarketcap.com/) supplies public financial and employee data from four CSV exports. The previous snapshot survives a rejected refresh. Domain and source links are local catalogue metadata. Market prices are delayed. Reporting definitions and time windows vary. Earnings refers to pretax earnings.
- `scripts/refresh.py` records retrieval time, plus specific fallbacks for BNP Paribas and Anthropic based on their disclosures. The map omits missing metrics. Company profiles and the comparison tool show a dash where a comparable figure is unavailable.
- `scripts/companies.txt` and `scripts/extended.json` hold the public selection and descriptive labels. `scripts/private.json` holds selected private companies with dated valuations of at least $10B and individual sources. Dates on directory estimates indicate the listing snapshot. Private figures, ownership, supply connections in `scripts/routes.json` and listing status require manual review. The Valuation layer combines market capitalizations and selected private estimates for scale only.
- The app uses local company marks from CompaniesLogo via CompaniesMarketCap and website favicons. They remain the property of their owners. Check the original terms before reusing third-party content.

Only the built files and the public snapshot are served. No other project, credentials, cloud database or API key are needed.

### Exploration music
The first click or key press starts the looping track. The speaker button saves the playback preference locally. Playback pauses while the document is hidden. The static package includes Exploration Theme by Cleyton Kauffman, CC0, converted to MP3. See [credits](public/CREDITS.txt) and the [original recording](https://opengameart.org/content/exploration-theme).
