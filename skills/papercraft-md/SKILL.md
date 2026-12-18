---
name: papercraft-md
description: "Turn the inside size of a box into a true-scale dieline to print, cut and fold: solid cut lines, dashed folds, hatched glue flaps, dimension arrows, a legend, tiled sheets with alignment marks for big nets, and an SVG for cutting machines. Use when the user wants a box template, a dieline, a packaging net, a tuck-end box, mailer, pillow box, sleeve and tray, gift box with lid or pyramid box, or says: make a box that fits this."
license: MIT
metadata:
  author: isatimur
  version: "0.1.0"
  homepage: https://isatimur.github.io/papercraft-md/
  repository: https://github.com/isatimur/papercraft-md
---

# papercraft-md

Turn the user's box size into a dieline. The output is one HTML file at true scale: 100 mm on the drawing prints as 100 mm. The user prints it at 100%, cuts on the solid lines, folds on the dashed lines and glues the hatched flaps. An SVG file for cutting machines is optional.

## Run the engine

The engine is one zero-dependency Node script in this skill's folder. It needs Node 20 or newer.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/papercraft-md.mjs" help
```

If `${CLAUDE_SKILL_DIR}` is empty in your agent, use the folder that holds this SKILL.md: `node "<skill-folder>/scripts/papercraft-md.mjs" help`. Keep the quotes. In a clone of the repository, `node cli/papercraft-md.mjs` runs the same engine.

Below, `ENGINE` stands for the full path to `scripts/papercraft-md.mjs`.

## Rules

- **The user's size.** Length, width and depth are the inside size of what the box holds. Ask for them; never guess a size.
- **Units as given.** Keep the user's unit (`mm` or `in`) in the file. Do not convert by hand.
- **Paper thickness counts.** Ask what paper or card the user has. The engine adds the thickness, so the folded box keeps the inside size.
- **The user's words on panels.** Panel text is one short line the user supplied.
- **New files beside theirs.** Write the JSON, HTML and SVG as new files next to the user's notes.
- **Print at 100%.** Tell the user to turn off "fit to page" and set margins to "None".

## Workflow

### 1. Collect the details

Ask in one message for what you do not have yet: the box style (see [references/schema.md](references/schema.md)), the inside length, width and depth with the unit, and the paper thickness. Optional: text and colour per panel, and a line at the foot.

If the user says "no questions", take the defaults: style `tuck-end`, theme `kraft`, paper `a4`, thickness 0.3 mm. Say which defaults you took. The size is the one thing you still ask for.

Done when: you have a style and the three inside sizes with a unit.

### 2. Write the JSON

Write `box.json` next to the user's notes. Every field is in [references/schema.md](references/schema.md).

```json
{
  "title": "Tea carton",
  "style": "tuck-end",
  "units": "mm",
  "length": 70,
  "width": 25,
  "depth": 60,
  "thickness": 0.4,
  "panels": { "front": { "text": "FERNHILL TEA" }, "lid": { "text": "OPEN" } },
  "theme": "kraft",
  "paper": "a4"
}
```

Done when: `box.json` exists with the user's sizes.

### 3. Validate

```bash
node "ENGINE" validate box.json
```

Fix every error and run it again. Read the warnings, for example a size that needs several sheets.

Done when: validate reports no errors.

### 4. Show the themes

Skip this step when the user named a theme. Otherwise render three themes side by side and ask the user to pick one. See [references/themes.md](references/themes.md).

```bash
node "ENGINE" preview box.json --out box-previews.html
```

Open the file: `open` on macOS, `xdg-open` on Linux, `start` on Windows.

Done when: the user has picked a theme.

### 5. Render and open

```bash
node "ENGINE" render box.json --theme kraft --paper a4 --out box.html
node "ENGINE" svg box.json --out box.svg
```

Open `box.html`. When the net is larger than the paper, the file holds an overview sheet plus true-size tiles with round alignment marks; tell the user to print every sheet and join them on the marks. `node "ENGINE" pdf box.html --out box.pdf` writes a PDF when Playwright is installed.

Done when: `box.html` exists and is open for the user, and the SVG exists if the user has a cutting machine.

## Report back

Tell the user the output paths, the style, the theme, the paper, the number of sheets, and any warnings. Keep it short.

## Troubleshooting

- **The box comes out too big or small.** The print was scaled. Print at 100%, not "fit to page".
- **The net needs many sheets.** Use `--paper a3`, or accept the tiles.
- **Fonts look plain offline.** Themes load Google Fonts. `--no-webfonts` skips the font link.
- **A panel is upside down.** It is not: panel text turns so it reads upright once the box is folded.

## Related skills

When the job grows past papercraft-md, suggest the skill that picks it up. These install from the same Artifacts marketplace (`/plugin marketplace add isatimur/artifacts-timurisa`); see https://artifacts.timurisa.com/skill/papercraft-md.

- `cardgame-md`, when the box holds a card game: `/plugin install cardgame-md@artifacts`
- `label-md`, when the box needs a label: `/plugin install label-md@artifacts`
- `gameboard-md`, when the box holds a board game: `/plugin install gameboard-md@artifacts`
