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
2. Run `blender -b -P scripts/studio_portraits.py` from the repo root. The script adjusts proportions, hair and selected materials in memory, then renders 320 × 480 transparent PNGs with 12 Cycles samples. It leaves the source Blender files untouched. Each manifest entry needs a pose in the script.
3. Run `npm test`, `npm run build` and `python scripts/package_static.py`. Check the studio files in the ZIP. Open a leader and guest card to inspect both images separately from the island characters.
