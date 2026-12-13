# World0 character assets

## Default island figures

The full roster now uses the standing style tested on five people. No query parameter is required. The 53 slugs in `src/studioPeople.json` cover 38 leaders and 15 guest creators. Check `src/leadership.json` for roles and `src/people.ts` for visitor assignments. The site shows a single visiting host per participating company.

| Asset | Purpose |
| --- | --- |
| `output/IslandMasters/<slug>.blend` | Local source scene shared by the profile render and 3D export. |
| `public/models/standing/<slug>.glb` | Static waterfront models. Their feet and contact shadows share a ground point. |
| `public/figures/studio/<slug>.png` | Studio profile portraits and loading placeholders. |
| `public/figures/<slug>.png` | Original portraits. Elon keeps this original portrait and the matching original Blender proportions. |
| `public/models/figures/<slug>.glb` | Older rigged models kept for compatibility. The map now uses the standing models. |
| `src/islandPilot.json` | Original five-person render subset for the Blender command only. |
| `figure-review/` | Local experiments outside the production build. |

## Visibility

The map loads models when islands are close enough to see people, including during manual exploration. Each instance uses a company and person key. Selecting the island activates clickable nameplates. Label collisions, product inspection and the absence of a profile panel no longer remove the model. Distant views omit small figures. See `src/standing.ts` for the shared placement of the models, contact shadows and markers.

## Rebuild

1. Use the local base files in `output/World0-figures`. If missing, run `scripts/figures.py` with Blender 4.5 in a scratch checkout as it writes the original portraits.
2. Run `blender -b -P scripts/studio_portraits.py`. After a double dash, `--missing` skips finished pairs, `--pilot` limits the export to the first five, and `--models-only` preserves approved portrait files. The 320 × 480 PNGs use fixed studio lighting. The map has a different camera and daylight cycle.
3. Run `npm test`, `npm run build` and `python scripts/package_static.py`. Check a leader and guest together at SpaceX, three figures at OpenAI and four at Spotify. Check mobile labels and pan across the northern Energy islands.
