import {
  BasesAllOptions,
  BasesEntry,
  BasesPropertyId,
  Menu,
  parsePropertyId,
  QueryController,
} from 'obsidian';
import { AtelierBaseView } from './shared';

export const TABLE_VIEW_ID = 'atelier-table';

export const TABLE_VIEW_OPTIONS: BasesAllOptions[] = [
  {
    type: 'toggle',
    key: 'wrapCells',
    displayName: 'Wrap cell contents',
    default: true,
  },
  {
    type: 'dropdown',
    key: 'rowDensity',
    displayName: 'Row density',
    default: 'comfortable',
    options: {
      compact: 'Compact',
      comfortable: 'Comfortable',
      spacious: 'Spacious',
    },
  },
];

export class EnhancedTableView extends AtelierBaseView {
  type = TABLE_VIEW_ID;
  private visibleRowLimit = 120;

  constructor(controller: QueryController, parentEl: HTMLElement) {
    super(controller, parentEl);
  }

  onDataUpdated(): void {
    const shell = this.beginRender('ba-table-view');
    const density = String(this.config.get('rowDensity') ?? 'comfortable');
    shell.content.addClass('ba-density-' + density);
    if (this.config.get('wrapCells') === false) shell.content.addClass('ba-no-wrap');
    this.renderContent();
  }

  protected renderContent(): void {
    const content = this.contentEl;
    content.empty();

    const properties = this.getVisibleProperties();
    if (properties.length === 0) {
      this.createEmptyState(content, 'No visible properties', 'Use the Bases properties menu to add columns to this view.');
      return;
    }

    const groups = this.data.groupedData
      .map((group) => ({
        group,
        entries: group.entries.filter((entry) => this.matchesSearch(entry, properties)),
      }))
      .filter((item) => item.entries.length > 0);

    const total = groups.reduce((sum, item) => sum + item.entries.length, 0);
    if (total === 0) {
      this.createEmptyState(content, 'Nothing to show', 'No notes match this view or search query.');
      return;
    }

    const widths = this.readWidths();
    const alignments = this.readAlignments();
    const scroll = content.createDiv('ba-table-scroll');
    const table = scroll.createEl('table', { cls: 'ba-table' });
    const colgroup = table.createEl('colgroup');

    for (const propertyId of properties) {
      const col = colgroup.createEl('col');
      const width = widths[propertyId];
      if (typeof width === 'number' && Number.isFinite(width)) col.style.width = width + 'px';
    }

    const thead = table.createEl('thead');
    const headerRow = thead.createEl('tr');
    properties.forEach((propertyId, index) => {
      const header = headerRow.createEl('th', { cls: 'ba-table-header' });
      header.style.textAlign = alignments[propertyId] ?? 'left';

      const label = header.createSpan({ cls: 'ba-header-label', text: this.config.getDisplayName(propertyId) });
      label.setAttribute('title', this.config.getDisplayName(propertyId));

      const menuButton = header.createEl('button', {
        cls: 'ba-column-menu',
        text: '···',
        attr: { type: 'button', 'aria-label': 'Column options' },
      });
      menuButton.addEventListener('click', (event: MouseEvent) => {
        event.stopPropagation();
        this.openColumnMenu(propertyId, alignments[propertyId] ?? 'left', event);
      });

      const resizeHandle = header.createDiv('ba-column-resize');
      this.attachResizeHandle(resizeHandle, propertyId, colgroup.children[index] as HTMLTableColElement, widths);
    });

    const tbody = table.createEl('tbody');
    let remaining = this.visibleRowLimit;

    for (const item of groups) {
      if (remaining <= 0) break;
      const visibleEntries = item.entries.slice(0, remaining);
      if (visibleEntries.length === 0) continue;

      if (item.group.hasKey()) {
        const groupRow = tbody.createEl('tr', { cls: 'ba-group-row' });
        const groupCell = groupRow.createEl('td');
        groupCell.colSpan = properties.length;
        groupCell.createSpan({ cls: 'ba-group-label', text: item.group.key?.toString() ?? 'Untitled group' });
        groupCell.createSpan({ cls: 'ba-group-count', text: String(item.entries.length) });
      }

      for (const entry of visibleEntries) {
        const row = tbody.createEl('tr', { cls: 'ba-data-row' });
        row.addEventListener('dblclick', (event: MouseEvent) => {
          if ((event.target as HTMLElement).closest('.ba-editable-cell, input, button, a')) return;
          this.openEntry(entry);
        });

        properties.forEach((propertyId) => {
          const cell = row.createEl('td', { cls: 'ba-table-cell' });
          cell.style.textAlign = alignments[propertyId] ?? 'left';
          const value = entry.getValue(propertyId);
          this.renderValue(cell, value);
          this.makeEditable(cell, entry, propertyId);
        });
      }

      remaining -= visibleEntries.length;
    }

    if (total > this.visibleRowLimit) {
      const more = content.createEl('button', {
        cls: 'ba-load-more',
        text: 'Show more rows',
        attr: { type: 'button' },
      });
      more.addEventListener('click', () => {
        this.visibleRowLimit += 120;
        this.renderContent();
      });
      content.createDiv({ cls: 'ba-result-count', text: 'Showing ' + Math.min(total, this.visibleRowLimit) + ' of ' + total + ' notes' });
    } else {
      content.createDiv({ cls: 'ba-result-count', text: total + (total === 1 ? ' note' : ' notes') });
    }
  }

  private readWidths(): Record<string, number> {
    const raw = this.config.get('columnWidths');
    return raw && typeof raw === 'object' ? raw as Record<string, number> : {};
  }

  private readAlignments(): Record<string, string> {
    const raw = this.config.get('columnAlignments');
    return raw && typeof raw === 'object' ? raw as Record<string, string> : {};
  }

  private openColumnMenu(propertyId: BasesPropertyId, current: string, event: MouseEvent): void {
    const menu = new Menu();
    menu.addItem((item) => item.setTitle('Align left').setChecked(current === 'left').onClick(() => this.setAlignment(propertyId, 'left')));
    menu.addItem((item) => item.setTitle('Align center').setChecked(current === 'center').onClick(() => this.setAlignment(propertyId, 'center')));
    menu.addItem((item) => item.setTitle('Align right').setChecked(current === 'right').onClick(() => this.setAlignment(propertyId, 'right')));
    menu.addSeparator();
    menu.addItem((item) => item.setTitle('Reset column width').onClick(() => this.resetColumnWidth(propertyId)));
    menu.showAtMouseEvent(event);
  }

  private setAlignment(propertyId: BasesPropertyId, alignment: string): void {
    const next = Object.assign({}, this.readAlignments(), { [propertyId]: alignment });
    this.config.set('columnAlignments', next);
    this.renderContent();
  }

  private resetColumnWidth(propertyId: BasesPropertyId): void {
    const next = Object.assign({}, this.readWidths());
    delete next[propertyId];
    this.config.set('columnWidths', next);
    this.onDataUpdated();
  }

  private attachResizeHandle(
    handle: HTMLElement,
    propertyId: BasesPropertyId,
    column: HTMLTableColElement,
    currentWidths: Record<string, number>,
  ): void {
    handle.addEventListener('pointerdown', (event: PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const startX = event.clientX;
      const startWidth = column.getBoundingClientRect().width || currentWidths[propertyId] || 180;
      let nextWidth = startWidth;

      const move = (moveEvent: PointerEvent): void => {
        nextWidth = Math.max(96, Math.min(720, startWidth + moveEvent.clientX - startX));
        column.style.width = nextWidth + 'px';
      };

      const finish = (): void => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', finish);
        document.removeEventListener('pointercancel', finish);
        const next = Object.assign({}, this.readWidths(), { [propertyId]: Math.round(nextWidth) });
        this.config.set('columnWidths', next);
      };

      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', finish);
      document.addEventListener('pointercancel', finish);
    });
  }
}
