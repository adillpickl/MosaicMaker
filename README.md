# Mosaic Maker

Mosaic Maker generates mosaic patterns (stained glass, rose windows, florals, geometric tiles) and turns them into **3D-printable press-fit kits**:

- a **base** with raised lead lines that form a pocket for every piece,
- one **print plate per color** with every piece laid out flat,
- a **unique ID** on every piece (color letter + number, like `C12`), set into its pocket and, mirrored, into the back of the piece. Both use a separate filament through Bambu Studio **modifiers**,
- an optional **keyhole** (one or two) on the back for wall hanging,
- a printable **ID key** showing where every piece goes.

Exports are a single multi-plate **Bambu Studio 3MF** (base plate + one plate per color).

## Use it

Open `index.html` in a browser. It is one self-contained page; libraries load from public CDNs.

1. **Pattern:** pick a style and adjust its sliders; *Shuffle* gives a new layout.
2. **Frame:** shape, size and printer; *Fit height to printer bed* scales the design to fit the bed.
3. **Colors:** hit **Random palette** (pick a mood: pastel, vintage, retro, neon, jewel, earthy, ocean, floral, sunset, or a generated color harmony), or edit the palette (slot number = Bambu filament slot), choose which colors fill each part of the pattern, then click pieces in the preview to repaint them.
4. **Fit & thickness:** lead width, press-fit clearance, base/wall/piece thickness, ID inlay depth.
5. **IDs & keyhole:** numbers on the base and pieces, base only, pieces only, or **no numbers** at all; ID text size limits; keyholes.
6. **Export:** *Download Bambu 3MF* and *Download ID key*.

### Avoiding the "load geometry data only" warning

A Bambu Studio project normally carries a full `project_settings.config` for its printer and filaments. Mosaic Maker cannot guess that file for every printer and Studio version, so without one Studio warns and loads geometry only (plates, colors and modifiers still come through).

Tested on Bambu Studio 2.08 with an H2C: with a template, the file opens with all plates, colors and ID modifiers and no warnings. To get a clean project: in Bambu Studio choose your printer, load your filaments in palette order (slot 1 = color A, and so on), save an **empty project**, and pick it under **Frame → Bambu project template**. Exports then include that file, with filament colors set from the palette.

Pieces that would be too small to print are merged, not dropped: each one joins the neighbor it shares the longest edge with, takes that neighbor's color, and the base pocket grows to match. **Smallest piece** (Fit & thickness) sets the cutoff, 4 mm across by default. Nothing goes under 14 mm³, because Bambu Studio offers to rescale the *whole* file whenever one object is under 8 mm³, which distorts every part if you accept. The prime tower is placed beside the base and in a reserved top band on the color plates.

## How it's built

| File | What it does |
|---|---|
| `src/core.js` | Engine with no UI: frame shapes, pattern generators, lead lines and clearance (Clipper polygon offsets), ID fitting with a built-in stroke font, prism extrusion (earcut), plate packing, and the Bambu 3MF writer. |
| `src/ui.js` | The app: panel controls, 2D design view with click-to-paint, 3D kit view (three.js), print-plate view, exports. |
| `src/page.html` | Page markup and styles. |
| `build.sh` | Joins the three into `index.html`. |

Pipeline: **generator → regions → tiny regions merged → pockets** (region shrunk by half the lead width) **→ pieces** (pocket shrunk by the clearance) **→ IDs** (fitted inside each pocket / mirrored piece back) **→ meshes → plates → 3MF**.

### Base layers (bottom to top)
`0–1.2 mm` keyhole slot · `1.2–3.0 mm` keyhole chamber · solid backing · ID modifier just under the pocket floor · walls (lead lines) above the floor.

## Develop

```bash
npm install          # local copies of the libraries, for tests
npm test             # engine test: every generator x frame, watertight piece meshes
./build.sh           # rebuild index.html after editing src/
pip install playwright && python tests/browser_views.py    # screenshots of each view
python tests/browser_export.py                             # full 3MF + key export in a headless browser
```

## Roadmap

- **V2:** import an image or SVG (line art) and turn it into a kit.
- More generators (Art Nouveau curves, sunflowers, mandalas), saved presets.
- Per-piece split/merge editing.
