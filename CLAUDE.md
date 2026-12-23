# Mosaic Maker: notes for coding sessions

## Layout
- Edit `src/core.js` (engine), `src/ui.js` (app), `src/page.html` (markup/styles); run `./build.sh` to regenerate `index.html`. Never hand-edit `index.html`.
- Tests: `npm install`, then `npm test` (engine), then `python tests/browser_export.py` (full export in headless Chrome).

## Bambu Studio 3MF: lessons learned (tested on Studio 2.08.02.61, H2C)
- **A project needs a real `Metadata/project_settings.config`.** Without one, Studio warns "The 3mf file has invalid config, load geometry data only", **drops every plate** and piles all objects onto the current printer's bed. A config built by hand from Bambu's GitHub profiles won't pass the check. Use the one from a project saved in the user's own Studio (the **Bambu project template** input). Set `Application` in `3D/3dmodel.model` to that template's `version`.
- **Per-object size check:** if any object is under **8 mm³**, Studio asks to rescale the whole model to mm/inches, and saying Yes distorts every part. No piece may go under 14 mm³ (`minPieceArea()`). Too-small regions are merged into the longest-edge neighbor by `mergeSmall()`, never dropped, since a dropped piece leaves a solid blob in the base. Keep that rule.
- **IDs are `modifier_part` volumes** with their own `extruder`, sitting inside a solid body (no boolean cut). They must stay inside the body.
- **Prime tower:** `wipe_tower_x/y` are per-plate arrays in the project config. Keep the tower off the base (placed beside it) and keep a free band (`MM.TOWER`) at the top of colour plates.
- Plate layout: plates are laid out in a grid of `ceil(sqrt(n))` columns with a stride of bed size × 1.2. Objects carry translation-only build transforms; the `<plate>` entries in `model_settings.config` assign instances to plates.
- **Verify by opening the file in Bambu Studio**, not just by inspecting the zip. Studio's log files are encrypted, so they don't help with debugging.

## Content
- Patterns and palettes are original. Don't add copyrighted characters, artwork or scraped palette collections; this repo is public.
