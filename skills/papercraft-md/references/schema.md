# Box JSON

One box is one JSON object. The JSON Schema is in [../schema.json](../schema.json).

| Field | Required | Type | Limit | What it holds |
| --- | --- | --- | --- | --- |
| `title` | yes | string | 1 to 80 characters | The name of the job, printed above the drawing. |
| `style` | yes | string | see below | `tuck-end`, `mailer`, `pillow`, `sleeve-tray`, `gift-box` or `pyramid`. |
| `length` | yes | number | 10 to 1500 mm | Inside length, left to right across the front. |
| `width` | yes | number | 10 to 1500 mm | Inside width, front to back. |
| `depth` | yes | number | 10 to 1500 mm | Inside depth, bottom to top. For a pillow box: the thickness at the middle of each end. |
| `units` | no | `mm` or `in` | default `mm` | The unit of every size in the file. |
| `thickness` | no | number | 0.05 to 3 mm | Paper thickness. Default 0.3 mm (0.012 in). The engine adds it to the folds so the inside size holds. |
| `lidDepth` | no | number | | Gift box only: inside depth of the lid. |
| `panels` | no | object | | Artwork per panel: `{ "front": { "text": "FERNHILL", "color": "#224433" } }`. `text` is one line, up to 40 characters. `color` is hex. |
| `note` | no | string | 140 characters | One line at the foot of the sheet. |
| `theme` | no | string | default `kraft` | See [themes.md](themes.md). |
| `paper` | no | string | default `a4` | `a4`, `letter` or `a3`. The sheet turns landscape when that fits better. |
| `lang` | no | string | default `en` | BCP 47 tag. Arabic, Hebrew, Persian and Urdu set the page right to left. |

## Styles and their panels

Run `node "ENGINE" styles` for the live list.

| Style | Panels |
| --- | --- |
| `tuck-end` | front, back, left, right, lid, bottom |
| `mailer` | lid, front, back, left, right, base |
| `pillow` | front, back |
| `sleeve-tray` | top, front, bottom, back, tray-base, tray-front, tray-back, tray-left, tray-right |
| `gift-box` | lid, lid-front, lid-back, lid-left, lid-right, base, front, back, left, right |
| `pyramid` | base, front, back, left, right |

Text turns with its panel, so it reads upright once the box is folded. A panel without text shows a small grey name.
