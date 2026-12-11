import {
  BasesEntry,
  BasesPropertyId,
  BasesView,
  Notice,
  parsePropertyId,
  QueryController,
  RenderContext,
  Value,
} from 'obsidian';

export interface ViewShell {
  toolbar: HTMLElement;
  actions: HTMLElement;
  content: HTMLElement;
}

export abstract class AtelierBaseView extends BasesView {
  protected rootEl: HTMLElement;
  protected contentEl: HTMLElement;
  protected searchQuery = '';

  protected constructor(controller: QueryController, parentEl: HTMLElement) {
    super(controller);
    this.rootEl = parentEl.createDiv('bases-atelier-view');
    this.contentEl = this.rootEl.createDiv('ba-content');
  }

  protected beginRender(viewClass: string): ViewShell {
    this.rootEl.empty();
    this.rootEl.className = 'bases-atelier-view ' + viewClass;

    const toolbar = this.rootEl.createDiv('ba-toolbar');
    const searchWrap = toolbar.createDiv('ba-search-wrap');
    const searchInput = searchWrap.createEl('input', {
      cls: 'ba-search-input',
      attr: {
        type: 'search',
        placeholder: 'Search this view',
        'aria-label': 'Search this view',
      },
    });
    searchInput.value = this.searchQuery;
    searchInput.addEventListener('input', () => {
      this.searchQuery = searchInput.value;
      this.contentEl.empty();
      this.renderContent();
    });

    const actions = toolbar.createDiv('ba-toolbar-actions');
    this.contentEl = this.rootEl.createDiv('ba-content');
    return { toolbar, actions, content: this.contentEl };
  }

  protected abstract renderContent(): void;

  protected getVisibleProperties(): BasesPropertyId[] {
    const configured = this.config.getOrder();
    return configured.length > 0 ? configured : this.data.properties;
  }

  protected getValue(entry: BasesEntry, propertyId: BasesPropertyId): Value | null {
    return entry.getValue(propertyId);
  }

  protected getValueText(entry: BasesEntry, propertyId: BasesPropertyId): string {
    const value = this.getValue(entry, propertyId);
    return value ? value.toString() : '';
  }

  protected renderValue(target: HTMLElement, value: Value | null): void {
    target.empty();
    if (!value) {
      target.addClass('ba-value-empty');
      return;
    }

    try {
      value.renderTo(target, new RenderContext());
    } catch {
      target.setText(value.toString());
    }

    if (!target.textContent?.trim() && target.children.length === 0) {
      target.addClass('ba-value-empty');
    }
  }

  protected matchesSearch(entry: BasesEntry, properties: BasesPropertyId[]): boolean {
    const query = this.searchQuery.trim().toLocaleLowerCase();
    if (!query) return true;

    const values = [entry.file.basename, entry.file.path];
    for (const propertyId of properties) {
      values.push(this.getValueText(entry, propertyId));
    }

    return values.join(' ').toLocaleLowerCase().includes(query);
  }

  protected createToolbarButton(
    parent: HTMLElement,
    label: string,
    ariaLabel: string,
    callback: () => void,
  ): HTMLButtonElement {
    const button = parent.createEl('button', {
      cls: 'ba-toolbar-button',
      text: label,
      attr: { type: 'button', 'aria-label': ariaLabel, title: ariaLabel },
    });
    button.addEventListener('click', callback);
    return button;
  }

  protected createEmptyState(parent: HTMLElement, title: string, description: string): void {
    const empty = parent.createDiv('ba-empty-state');
    empty.createDiv({ cls: 'ba-empty-title', text: title });
    empty.createDiv({ cls: 'ba-empty-description', text: description });
  }

  protected openEntry(entry: BasesEntry): void {
    void this.app.workspace.getLeaf(false).openFile(entry.file);
  }

  protected makeEditable(cell: HTMLElement, entry: BasesEntry, propertyId: BasesPropertyId): void {
    if (parsePropertyId(propertyId).type !== 'note') return;

    cell.addClass('ba-editable-cell');
    cell.addEventListener('dblclick', (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      this.startCellEditor(cell, entry, propertyId);
    });
  }

  private startCellEditor(cell: HTMLElement, entry: BasesEntry, propertyId: BasesPropertyId): void {
    if (cell.querySelector('input.ba-cell-editor')) return;

    const original = this.getValueText(entry, propertyId);
    cell.empty();
    const input = cell.createEl('input', {
      cls: 'ba-cell-editor',
      attr: {
        type: 'text',
        'aria-label': 'Edit ' + this.config.getDisplayName(propertyId),
      },
    });
    input.value = original;
    input.focus();
    input.select();

    let finished = false;
    const finish = async (commit: boolean): Promise<void> => {
      if (finished) return;
      finished = true;

      if (commit && input.value !== original) {
        try {
          await this.updateNoteProperty(entry, propertyId, input.value);
        } catch (error) {
          console.error('[Bases Atelier] Failed to update property', error);
          new Notice('Could not save this property. Check the note and try again.');
        }
      }

      this.onDataUpdated();
    };

    input.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        void finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        void finish(false);
      }
    });
    input.addEventListener('blur', () => void finish(true));
  }

  protected async updateNoteProperty(
    entry: BasesEntry,
    propertyId: BasesPropertyId,
    input: string,
  ): Promise<void> {
    const property = parsePropertyId(propertyId);
    if (property.type !== 'note') {
      throw new Error('Only note properties can be edited.');
    }

    await this.app.fileManager.processFrontMatter(entry.file, (frontmatter) => {
      const fields = frontmatter as Record<string, unknown>;
      const current = fields[property.name];

      if (input.trim() === '') {
        delete fields[property.name];
        return;
      }

      if (Array.isArray(current)) {
        fields[property.name] = input.split(',').map((part) => part.trim()).filter(Boolean);
      } else if (typeof current === 'number') {
        const numberValue = Number(input);
        fields[property.name] = Number.isFinite(numberValue) ? numberValue : input;
      } else if (typeof current === 'boolean' && (input === 'true' || input === 'false')) {
        fields[property.name] = input === 'true';
      } else {
        fields[property.name] = input;
      }
    });
  }

  protected showError(message: string): void {
    new Notice(message);
  }
}
