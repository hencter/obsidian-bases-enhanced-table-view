import { Notice, Plugin } from 'obsidian';
import { EnhancedTableView, TABLE_VIEW_ID, TABLE_VIEW_OPTIONS } from './views/table';
import { CalendarView, CALENDAR_VIEW_ID, CALENDAR_VIEW_OPTIONS } from './views/calendar';
import { GalleryView, GALLERY_VIEW_ID, GALLERY_VIEW_OPTIONS } from './views/gallery';

export default class BasesAtelierPlugin extends Plugin {
  onload(): void {
    const tableRegistered = this.registerBasesView(TABLE_VIEW_ID, {
      name: 'Atelier table',
      icon: 'lucide-table',
      factory: (controller, containerEl) => new EnhancedTableView(controller, containerEl),
      options: () => TABLE_VIEW_OPTIONS,
    });

    const calendarRegistered = this.registerBasesView(CALENDAR_VIEW_ID, {
      name: 'Atelier calendar',
      icon: 'lucide-calendar-days',
      factory: (controller, containerEl) => new CalendarView(controller, containerEl),
      options: () => CALENDAR_VIEW_OPTIONS,
    });

    const galleryRegistered = this.registerBasesView(GALLERY_VIEW_ID, {
      name: 'Atelier gallery',
      icon: 'lucide-layout-grid',
      factory: (controller, containerEl) => new GalleryView(controller, containerEl),
      options: () => GALLERY_VIEW_OPTIONS,
    });

    if (!tableRegistered || !calendarRegistered || !galleryRegistered) {
      new Notice('Bases Atelier requires the Obsidian Bases core plugin. Enable Bases, then reload this plugin.');
    }
  }
}
