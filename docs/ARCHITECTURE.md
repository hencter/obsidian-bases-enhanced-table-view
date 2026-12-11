# Architecture

## Product boundary

Bases Atelier is a renderer and interaction layer for Obsidian Bases. It does not own notes, define a new note schema, or persist user content outside the vault.

\`\`\`
Obsidian Vault
  └─ Markdown files + Frontmatter
        │
        ▼
Obsidian Bases query engine
  ├─ Source selection
  ├─ Filters
  ├─ Sort order
  ├─ Formula evaluation
  └─ Grouping
        │
        ▼
Bases Atelier views
  ├─ Atelier table
  ├─ Atelier calendar
  └─ Atelier gallery
        │
        ▼
Obsidian workspace + Frontmatter API
\`\`\`

## Module boundaries

- \`src/main.ts\`: plugin lifecycle and view registration.
- \`src/views/shared.ts\`: shared Bases view behavior, search, value rendering, note opening, and safe Frontmatter editing.
- \`src/views/table.ts\`: grouped table rendering, wrapping, column resizing, alignment, and incremental row rendering.
- \`src/views/calendar.ts\`: date property resolution, month/agenda layouts, quick creation, and date drag-and-drop.
- \`src/views/gallery.ts\`: card layout and local/remote cover resolution.
- \`src/utils/date.ts\`: date parsing and calendar arithmetic.
- \`styles.css\`: scoped, theme-aware styling.

## Data flow

1. Obsidian executes the Base query.
2. The view receives a new \`BasesQueryResult\` and re-renders in \`onDataUpdated()\`.
3. The table and gallery consume \`groupedData\` to preserve the Base's group order.
4. The calendar consumes the filtered flat \`data\` list and maps entries to date ranges.
5. A user edit writes through \`processFrontMatter()\`; Bases then refreshes the query and calls the view again.

Views must not retain \`BasesEntry\` or query-result references between updates. Obsidian recreates these objects when the data changes.

## View preferences

Presentation-only settings are stored in the active view configuration:

- Table: \`columnWidths\`, \`columnAlignments\`, \`wrapCells\`, \`rowDensity\`.
- Calendar: \`dateProperty\`, \`endDateProperty\`, \`titleProperty\`, \`weekStart\`.
- Gallery: \`coverProperty\`, \`titleProperty\`, \`cardSize\`.

These settings do not modify note content.

## Editing rules

- Only properties whose Bases property ID source is \`note\` can be edited.
- File and formula properties are read-only.
- Existing scalar types are preserved where possible: numbers remain numbers, booleans remain booleans, and arrays are edited as comma-separated values.
- Empty input removes the Frontmatter property.
- Calendar drag-and-drop writes an ISO date string and preserves a time suffix when the existing value is a date-time string.

## Performance

- The table renders an initial 120 rows and progressively reveals more rows on demand.
- The gallery renders the current filtered set and uses lazy loading for cover images.
- The calendar uses a fixed 42-cell month grid and computes visible events only when the view updates.
- No background vault-wide scan, telemetry, or network request is performed.

## Known limitations for the first milestone

- Inline editing is intentionally limited to note-backed Frontmatter properties.
- Multi-value fields are edited as comma-separated values; complex YAML objects are not edited inline.
- Column width and alignment are configured per view, not globally.
- Calendar drag-and-drop is disabled for formula and file date properties.
- The first build still needs interaction testing in a real Obsidian vault, including mobile layouts and large Bases.
