# World0 character assets

## Studio portrait release

The 15 published portraits are listed in `src/studioPeople.json`. The first five are Elon Musk, Sam Altman, Jensen Huang, Tim Cook and Lex Fridman. The ten additions are Jeff Bezos, Demis Hassabis, Daniela Amodei, Larry Ellison, John Ternus, Nikhil Kamath, Dwarkesh Patel, Marques Brownlee, Mukesh Ambani and Lei Jun. These include visiting hosts. Check `src/leadership.json` for roles and `src/people.ts` for visitor assignments.

| Asset | Where it appears |
| --- | --- |
| `public/figures/studio/<slug>.png` | Revised transparent Blender portrait. The profile, directory and flat island marker use this via `figureFor` for the 15 listed people. |
| `public/figures/<slug>.png` | Original full-body portrait. Still used by everyone outside the studio list. Remove a slug from the list to revert its portrait. |
| `public/portraits/<slug>.png` | Separate portrait assets. Roster photo keys use this prefix, which `figureFor` remaps for full-body display. |
| `public/elon-marker.png` | Legacy Elon artwork. The current roster uses the same Elon slug at SpaceX and Tesla. |
| `public/models/figures/<slug>.glb` | Existing real-time island model. This release leaves the geometry, materials and motion of these files unchanged. |
| `figure-review/` | Local experiments only. The five static GLBs, proofs and review pages are outside the production build. |

## Why the island looks different

The Blender portrait has fixed framing and soft studio light. The island camera and scene lighting affect the live model. In `src/scene.ts` the live class hides the PNG once the model is available. The existing cast stays at assigned spots, glances toward visitors and returns to idle. Reduced motion suppresses those gestures. A portrait change alone cannot change the live geometry.

## Repeat and verify

1. The source files are local under `output/World0-figures/<slug>.blend`. If missing, generate the required base figures with `scripts/figures.py` in Blender 4.5 using a scratch checkout because that script also writes original PNGs.
2. Run `blender -b -P scripts/studio_portraits.py` from the repo root. The script adjusts proportions, hair and selected materials in memory, then renders 320 Ã— 480 transparent PNGs with 12 Cycles samples. It leaves the source Blender files untouched. Each manifest entry needs a pose in the script.
3. Run `npm test`, `npm run build` and `python scripts/package_static.py`. Check the studio files in the ZIP. Open a leader and guest card to inspect both images separately from the island characters.

## Five-person island pilot

Add `?studio=5&company=SPCX` to the map URL. The default map retains its normal cast. In the pilot, `src/islandPilot.json` selects five static models. SpaceX has Elon Musk and visiting host Lex Fridman on a fresh visit. OpenAI has Sam Altman, NVIDIA has Jensen Huang and Apple has Tim Cook. Elon uses the original `public/figures/elon-musk.png` and original Blender scene. The other four use studio variants.

Run Blender 4.5 with `-b -P scripts/studio_portraits.py -- --pilot` to rebuild the local masters, matching PNGs and static GLBs. Add `--models-only` after `--pilot` to keep the existing approved PNGs byte-for-byte. The master files are in `output/IslandMasters`. Keep them local. The exported standing models live under `public/models/standing`. The original rigged assets stay in `public/models/figures`.

The pilot uses the main map. `src/standing.ts` places a fixed model and shadow together on waterfront grass. Model bounds determine the nameplate and clickable area. With WebGL unavailable, the portrait remains the fallback. Verify the label and profile on mobile and desktop before changing the pilot list.
