# Technical research

Research date: 2026-12-11

## Primary extension point

Obsidian documents a public custom Bases view API. A plugin registers a view with \`Plugin.registerBasesView()\`, extends \`BasesView\`, and renders the current query result in \`onDataUpdated()\`.

Official references:

- https://docs.obsidian.md/plugins/guides/bases-view
- https://docs.obsidian.md/Reference/TypeScript+API/BasesView
- https://docs.obsidian.md/Reference/TypeScript+API/BasesViewConfig
- https://docs.obsidian.md/Reference/TypeScript+API/BasesEntryGroup
- https://help.obsidian.md/bases

The query result already reflects the Base query, including filters, sorting, and formula evaluation. A view can use \`data.data\` for flat entries or \`data.groupedData\` to preserve Base grouping. \`config.getOrder()\` provides the user-configured property order.

## Prior art reviewed

- Calendar Bases: https://github.com/edrickleong/obsidian-calendar-bases
  - FullCalendar-based month calendar, multi-day entries, and frontmatter date updates.
- Bases Plus: https://github.com/heykim109/obsidian-bases-plus
  - Multiple custom views and an enhanced table implementation.
- Bases Auto Row Height: https://github.com/mnaoumov/obsidian-bases-auto-row-height
  - Demonstrates the value of wrapped content and automatic row sizing in the native table.
- Bases Paginator: https://github.com/sean2077/obsidian-bases-paginator
  - Demonstrates a custom table view with search, filters, sorting, and pagination.

## Key decisions

1. Register independent custom views instead of patching the built-in Bases table DOM. Internal DOM structure and virtualization are implementation details and may change between Obsidian versions.
2. Keep the Markdown files and Frontmatter as the source of truth. Do not add a second database.
3. Reuse the Bases query result for filters, sort order, formulas, and grouping. Add only a lightweight local search field in the view.
4. Persist presentation preferences through \`BasesViewConfig.set()\`: column widths, column alignment, and view-specific options.
5. Write only note-backed properties through \`app.fileManager.processFrontMatter()\`. File metadata and formula properties remain read-only.
6. Avoid external runtime dependencies in the first milestone. The calendar uses a small local date utility rather than a full calendar framework.

## Compatibility

The custom view API was introduced in Obsidian 1.10.0. The calendar's quick-create action uses \`BasesView.createFileForView()\`, available since 1.10.2, so the plugin declares Obsidian 1.10.2 as its minimum version.

The API is public, but the implementation still requires real-vault testing across current desktop and mobile Obsidian builds. No compatibility claim should be made solely from TypeScript compilation.
