# papercraft-md

[![CI](https://github.com/isatimur/papercraft-md/actions/workflows/ci.yml/badge.svg)](https://github.com/isatimur/papercraft-md/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/isatimur/papercraft-md)](https://github.com/isatimur/papercraft-md/releases)
[![Website](https://img.shields.io/badge/site-isatimur.github.io-17181b)](https://isatimur.github.io/papercraft-md/)

Give your agent the inside size of a box, get a dieline to print, cut and fold.

![A tuck-end box dieline at true scale: cut lines, dashed folds, a hatched glue flap and orange dimension arrows](site/shots/kraft.jpg)

papercraft-md is an agent skill for Claude Code, Cursor, Codex and other coding agents, with a zero-dependency Node CLI. Website: https://isatimur.github.io/papercraft-md/

## What it does

- Turns the inside size of a box into a dieline: solid cut lines, dashed fold lines, hatched glue flaps, dimension arrows and a legend.
- Prints at true scale. 100 mm on the drawing prints as 100 mm.
- Builds six styles: tuck-end, mailer, pillow box, sleeve and tray, gift box with lid, pyramid.
- Adds the paper thickness, so the folded box keeps the inside size.
- Tiles a big net across sheets with alignment marks, and writes an SVG with cut and fold layers for cutting machines.
- Ships five themes, escapes all user text and turns panel text so it reads upright once folded.

## Install

Claude Code:

```text
/plugin marketplace add isatimur/papercraft-md
/plugin install papercraft-md@papercraft-md
```

Cursor, Codex and other agents ([skills.sh](https://skills.sh)):

```bash
npx skills add isatimur/papercraft-md
```

Command line (Node 20 or newer):

```bash
npx github:isatimur/papercraft-md render box.json --out box.html
```

## Ask your agent

> Make me a tuck-end box for ten tea sachets. Inside it is 70 by 25 by 60 millimetres, and my card is 0.4 mm thick.

The skill will:

1. Ask for the style, the inside size, the unit and the paper thickness.
2. Write a small JSON file next to your notes.
3. Validate it and fix every problem it finds.
4. Show the box in three themes, so you can pick one.
5. Render the dieline and open it for you to print.

The skill never guesses a size.

## Themes

`kraft` (default), `blueprint`, `studio`, `atelier` and `sketch`. See [skills/papercraft-md/references/themes.md](skills/papercraft-md/references/themes.md).

## Use the CLI

```text
npx github:isatimur/papercraft-md validate box.json
npx github:isatimur/papercraft-md render   box.json [--theme kraft|blueprint|studio|atelier|sketch] [--paper a4|letter|a3] [--out box.html]
npx github:isatimur/papercraft-md preview  box.json [--themes a,b,c] [--out previews.html]
npx github:isatimur/papercraft-md svg      box.json [--out box.svg]
npx github:isatimur/papercraft-md pdf      box.html [--out box.pdf]    # only when Playwright is installed
npx github:isatimur/papercraft-md themes
npx github:isatimur/papercraft-md styles
```

Print at 100% with margins set to "None". The input format is in [skills/papercraft-md/references/schema.md](skills/papercraft-md/references/schema.md) and [schema/papercraft-md.schema.json](schema/papercraft-md.schema.json). The six examples in [examples/](examples/) are fictional.

## Develop

Run `npm install` once. It fetches [skill-kit](https://github.com/isatimur/skill-kit), which runs the checks below.

```bash
npm test             # engine, XSS, CLI and repo tests (node --test)
npm run check        # manifests, versions, layout, site links, npm pack contents
npm run print-check  # every example x theme x paper prints on its sheets at 1 mm = 1 mm (needs Playwright)
npm run site         # rebuild site/examples, site/shots and the sitemap (needs Playwright)
npm run og           # rebuild og.png, the favicons and the plugin icon (needs Playwright)
npm run shots        # screenshot the site at 1440, 768 and 390 px (needs Playwright)
```

Set `PLAYWRIGHT_PATH` if Playwright is installed where Node cannot find it. See [CONTRIBUTING.md](CONTRIBUTING.md).

## More agent skills

[presentation-md](https://github.com/isatimur/presentation-md) (slide decks), [menu-md](https://github.com/isatimur/menu-md) (menus), [invoice-md](https://github.com/isatimur/invoice-md) (invoices) and [certificate-md](https://github.com/isatimur/certificate-md) (certificates).

## License

MIT. See [LICENSE](LICENSE). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.
