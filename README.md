# Islescope

Explore companies as 3D islands, visit product exhibits and follow documented supply routes. Built with React, TypeScript, Three.js and Vite. A data snapshot is included for local exploration.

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

## Explore

- Start in Technology. Choose a sector or World view to travel. Search with / and select a company, brand or product. Arrow keys pan the focused map. Shift-drag rotates it.
- Campus is the default. Its area score blends ratios raised to 0.8 for valuation relative to $1T (50%), employee count relative to 180,000 (25%) and revenue relative to $300B (25%). The valuation term substitutes for each missing input. Apply a land factor of 1, 1.3, 1.8 or 2.5 according to activity in `src/campus.ts`. These choices model space needs and are not measurements. Ranking, search and hover use valuation on this layer.
- Revenue, Employees and Valuation each use one uncompressed measure. Each polygon is normalized by the shoelace formula. Sizes are comparable within the same layer and camera zoom. Use Compare for precise numbers. Small companies can be found through Companies.
- Open a country, then choose a campus landmark or workplace. Select the compass for zoom and rotation controls. The minimap tracks the camera. Cities, staff, routes and workplaces are illustrative. Department names can represent products, subsidiaries or typical business functions. None of these illustrations discloses real work locations or departmental headcounts.
- Supply chains displays one connection at a time. Sea paths route around islands. Air paths arc directly between companies. Either vehicle is an illustration of direction. Select a relationship to follow it and read the source. Lines represent documented supply, service and technology partnerships. They are not live freight positions or contractual volumes.

## Product catalog and atmosphere

Use the global search or the Products & activities drawer. Four labels stay on the map to keep the island readable. Further entries open directly on a 3D display stand. Add any number of names per company ID in `scripts/products.json`. Update `scripts/product-sources.json` when a reference is available. `python scripts/refresh.py --cached` rebuilds the local snapshot. Product lists are manually selected, include brands, services and projects, and are not inventories of currently sold SKUs. Company references provide context, not item-by-item validation. Model families and software screens are illustrative.

The sun button controls the 20-minute lighting cycle and individual presets. New sessions start in daylight. The satellite fades in above a camera span of 115, outside inspections and overhead mode.

## Island activity

Find SpaceX or Blue Origin and select Launch pad, then Start launch. The countdown and flight are replayable visual illustrations. Ambient scenes include delivery vehicles, conveyors, wind turbines, and cloud cooling systems. Reduced motion freezes ambient activity. Launch playback is always opt-in.

The compiled files in `dist` can also run on a static HTTP server at its web root. This edition reads the packaged snapshot. The Python server is required for scheduled refreshes. Rebuild before packaging new static data.

## Data and limits

The selected universe includes listed groups screened for $100B market cap, $50B trailing sales or 200,000 employees, plus selected regional and industry leaders. It omits some duplicates, controlled businesses and outliers. Screen membership and company identities are curated. No totals should be interpreted as an entire economy. A corporate revenue dollar is different from a dollar of GDP.

- [CompaniesMarketCap](https://companiesmarketcap.com/) supplies public financial and employee data from four CSV exports. The previous snapshot survives a rejected refresh. Domain and source links are local catalogue metadata. Market prices are delayed. Reporting definitions and time windows vary. Earnings refers to pretax earnings.
- `scripts/refresh.py` records retrieval time, plus specific fallbacks for BNP Paribas and Anthropic based on their disclosures. The map omits missing metrics. Company profiles and the comparison tool show a dash where a comparable figure is unavailable.
- `scripts/companies.txt` and `scripts/extended.json` hold the public selection and descriptive labels. `scripts/private.json` holds selected private companies with dated valuations of at least $10B and individual sources. Dates on directory estimates indicate the listing snapshot. Private figures, ownership, supply connections in `scripts/routes.json` and listing status require manual review. The Valuation layer combines market capitalizations and selected private estimates for scale only.
- The app uses local company marks from CompaniesLogo via CompaniesMarketCap and website favicons. They remain the property of their owners. Review data and branding permissions before any public redistribution.

Only the built files and the public snapshot are served. No other project, credentials, cloud database or API key are needed.

### Exploration music
The first click or key press starts the looping track. The speaker button saves the playback preference locally. Playback pauses while the document is hidden. The static package includes Exploration Theme by Cleyton Kauffman, CC0, converted to MP3. See [credits](public/CREDITS.txt) and the [original recording](https://opengameart.org/content/exploration-theme).
