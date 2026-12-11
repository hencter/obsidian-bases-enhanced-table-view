# Bases Atelier

A refined, local-first view system for [Obsidian Bases](https://help.obsidian.md/bases).

Bases Atelier adds three custom views through Obsidian's public Bases view API:

- **Atelier table** — automatic cell wrapping, content-aware row height, resizable columns, per-column alignment, grouped rows, quick search, and inline editing of note properties.
- **Atelier calendar** — month and agenda modes, configurable date/title properties, multi-day entries, drag-to-reschedule, and quick note creation on a date.
- **Atelier gallery** — responsive cards, optional cover images, property summaries, grouping, and quick search.

## Requirements

- Obsidian 1.10.2 or newer.
- The core **Bases** plugin must be enabled.
- No external services or network connection are required at runtime.

## Install for development

1. Clone this repository into your vault's \`.obsidian/plugins/obsidian-bases-enhanced-table-view\` directory.
2. Run \`npm install\`.
3. Run \`npm run dev\` while developing, or \`npm run build\` for a production bundle.
4. Reload Obsidian and enable **Bases Atelier** in **Settings → Community plugins**.
5. Open a \`.base\` file and select one of the **Atelier** layouts from the view selector.

Use a disposable test vault while developing. Do not test early builds against the only copy of important notes.

## Table

- Long values wrap by default and rows grow to fit their content.
- Drag the right edge of a column header to resize it.
- Open the column menu to set left, center, or right alignment, or reset the width.
- Double-click a note-backed cell to edit its Frontmatter value.
- File and formula properties are read-only.
- The view respects the current Base's query, filters, sorting, and grouping.
- Use the search field for an additional local search across visible properties.

## Calendar

Configure **Date property** in the view options. An optional **End date property** enables multi-day entries. Dragging an event updates note-backed date properties in Frontmatter. Formula and file properties can be displayed but cannot be edited by dragging.

The calendar accepts ISO dates, slash or dot separated dates, compact YYYYMMDD values, and JavaScript-parseable date-time strings.

## Gallery

Optionally select a **Cover image property**. The property may contain a vault link such as \`![[cover.png]]\`, a vault-relative path, or an HTTP(S) image URL. Local images stay local; remote images are only loaded when the selected property explicitly contains a remote URL.

## Data and privacy

Bases Atelier does not create a separate database. It reads the current Bases query result and writes editable values through Obsidian's Frontmatter API. It does not collect telemetry or send vault data to a server.

## Development status

This is the first implementation milestone. The public Bases view API is still relatively new, so compatibility should be rechecked after Obsidian upgrades. The project needs hands-on testing in desktop and mobile Obsidian before being treated as production-ready.

## License

MIT
