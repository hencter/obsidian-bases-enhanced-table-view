import {
  BasesEntry,
  BasesPropertyId,
  QueryController,
  ViewOption,
} from 'obsidian';
import { AtelierBaseView } from './shared';

export const GALLERY_VIEW_ID = 'atelier-gallery';

export const GALLERY_VIEW_OPTIONS: ViewOption[] = [
  {
    type: 'property',
    key: 'coverProperty',
    displayName: 'Cover image property',
    placeholder: 'Choose an image property',
  },
  {
    type: 'property',
    key: 'titleProperty',
    displayName: 'Card title',
    default: 'file.name',
  },
  {
    type: 'dropdown',
    key: 'cardSize',
    displayName: 'Card size',
    default: 'comfortable',
    options: {
      compact: 'Compact',
      comfortable: 'Comfortable',
      spacious: 'Spacious',
    },
  },
];

export class GalleryView extends AtelierBaseView {
  type = GALLERY_VIEW_ID;

  constructor(controller: QueryController, parentEl: HTMLElement) {
    super(controller, parentEl);
  }

  onDataUpdated(): void {
    const shell = this.beginRender('ba-gallery-view');
    const cardSizeValue = this.config.get('cardSize');
    const cardSize = typeof cardSizeValue === 'string' ? cardSizeValue : 'comfortable';
    shell.content.addClass('ba-card-size-' + cardSize);
    this.renderContent();
  }

  protected renderContent(): void {
    const content = this.contentEl;
    content.empty();

    const properties = this.getVisibleProperties();
    const groups = this.data.groupedData
      .map((group) => ({
        group,
        entries: group.entries.filter((entry) => this.matchesSearch(entry, properties)),
      }))
      .filter((item) => item.entries.length > 0);

    const total = groups.reduce((sum, item) => sum + item.entries.length, 0);
    if (total === 0) {
      this.createEmptyState(content, 'No notes to display', 'Notes matching this Base will appear here as cards.');
      return;
    }

    const coverProperty = this.config.getAsPropertyId('coverProperty');
    for (const item of groups) {
      if (item.group.hasKey()) {
        const heading = content.createDiv('ba-gallery-group-heading');
        heading.createSpan({ text: item.group.key?.toString() ?? 'Untitled group' });
        heading.createSpan({ cls: 'ba-group-count', text: String(item.entries.length) });
      }

      const grid = content.createDiv('ba-gallery-grid');
      item.entries.forEach((entry) => this.renderCard(grid, entry, properties, coverProperty));
    }

    content.createDiv({ cls: 'ba-result-count', text: total + (total === 1 ? ' note' : ' notes') });
  }

  private renderCard(
    parent: HTMLElement,
    entry: BasesEntry,
    properties: BasesPropertyId[],
    coverProperty: BasesPropertyId | null,
  ): void {
    const card = parent.createDiv('ba-gallery-card');
    card.addEventListener('click', () => this.openEntry(entry));

    const cover = card.createDiv('ba-card-cover');
    const imageSrc = coverProperty ? this.resolveImageSource(entry, coverProperty) : null;
    if (imageSrc) {
      const image = cover.createEl('img', {
        attr: {
          src: imageSrc,
          alt: entry.file.basename,
          loading: 'lazy',
        },
      });
      image.addEventListener('error', () => {
        image.remove();
        cover.addClass('is-placeholder');
      });
    } else {
      cover.addClass('is-placeholder');
      cover.createSpan({ cls: 'ba-card-placeholder-mark', text: entry.file.basename.slice(0, 1).toUpperCase() || 'N' });
    }

    const body = card.createDiv('ba-card-body');
    const titleProperty = this.config.getAsPropertyId('titleProperty');
    const title = titleProperty ? this.getValueText(entry, titleProperty).trim() : '';
    body.createDiv({ cls: 'ba-card-title', text: title || entry.file.basename });

    const metadata = body.createDiv('ba-card-properties');
    properties
      .filter((propertyId) => propertyId !== titleProperty && propertyId !== coverProperty)
      .slice(0, 4)
      .forEach((propertyId) => {
        const value = entry.getValue(propertyId);
        if (!value || !value.toString().trim()) return;

        const property = metadata.createDiv('ba-card-property');
        property.createDiv({ cls: 'ba-card-property-label', text: this.config.getDisplayName(propertyId) });
        const valueEl = property.createDiv('ba-card-property-value');
        valueEl.addEventListener('click', (event) => event.stopPropagation());
        this.renderValue(valueEl, value);
        this.makeEditable(valueEl, entry, propertyId);
      });

    card.createDiv({ cls: 'ba-card-path', text: entry.file.path });
  }

  private resolveImageSource(entry: BasesEntry, propertyId: BasesPropertyId): string | null {
    const raw = this.getValueText(entry, propertyId).trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;

    const wikilink = raw.match(/!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/);
    const linkPath = wikilink?.[1]?.trim() || raw;
    const file = this.app.metadataCache.getFirstLinkpathDest(linkPath, entry.file.path);
    if (!file) return null;

    return this.app.vault.getResourcePath(file);
  }
}
