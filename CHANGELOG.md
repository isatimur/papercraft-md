# Changelog

All notable changes to this project are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-02

First release.

### Added

- Agent skill `papercraft-md` for Claude Code, Cursor, Codex and other agents. The skill asks for the box size, writes a JSON file, validates it, shows theme previews and renders the dieline.
- Zero-dependency Node CLI (Node 20 or newer) with the commands `validate`, `render`, `preview`, `svg`, `pdf`, `themes` and `styles`.
- Six box styles: tuck-end, mailer, pillow, sleeve and tray, gift box with lid, pyramid. Sizes in mm or inches, with paper thickness.
- True-scale dielines on A4, US Letter and A3, with an overview and alignment marks when a net needs several sheets. SVG output with cut and fold layers.
- Five themes: `kraft`, `blueprint`, `studio`, `atelier` and `sketch`.
- Right-to-left text on panels. All user text is escaped.
- Website on GitHub Pages, built from real engine output.

[Unreleased]: https://github.com/isatimur/papercraft-md/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/isatimur/papercraft-md/releases/tag/v0.1.0
