# Changelog

Changes intended for users of this repository are recorded here. See [Versioning and compatibility](VERSIONING.md) for the release policy.

## 0.0.9 — 2026-12-23

- Refresh copyright notices and align Browser packages with the coordinated Core release.
- Add contextual document table row and column menus.
- Support scoped keyboard routing, cancellable pointer capture, Alt modifiers and resize cursors.
- Improve SVG path construction and embedded Canvas image scaling.

## 0.0.7 — 2026-12-19

- Reuse shared browser host adapters, dialogs and rendering utilities.
- Restore host cursor state across embedded Sheet sessions.
- Restore hidden rows and columns from the header context menu.
- Restore the sheet tab cleanly when a rename is canceled with Escape or ends after focus moves away.

## 0.0.4 — 2026-12-03

- Update Canvas overlay rendering and selection statistics in the Sheet status bar.
- Add custom sheet-tab actions and server-renderable toolbar layouts.

## 0.0.2 — 2026-11-27

- Update all four browser packages for the independent Sheet and Workbook kernels.
- Breaking: consume Sheet state, commands, queries, observations and view capabilities from their owning entry points.
- Update toolbars, formula input, filters, validation and npm examples; fix Escape routing, tab scrolling and dropdown focus.
- Point the document toolbar module entry to its published JavaScript build.

## Unreleased

- Added package repository, issue tracker, and runtime metadata.
- Added contribution, support, and community guidance.

No historical release is asserted by this file.
