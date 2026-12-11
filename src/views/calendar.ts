import {
  BasesEntry,
  BasesPropertyId,
  Notice,
  parsePropertyId,
  QueryController,
  ViewOption,
} from 'obsidian';
import { AtelierBaseView } from './shared';
import { addDays, daysBetween, formatDay, formatMonth, parseDateValue, preserveTime, startOfMonth, toDateKey } from '../utils/date';

export const CALENDAR_VIEW_ID = 'atelier-calendar';

export const CALENDAR_VIEW_OPTIONS: ViewOption[] = [
  {
    type: 'property',
    key: 'dateProperty',
    displayName: 'Date property',
    default: 'note.date',
    placeholder: 'Choose a date property',
    filter: (propertyId: BasesPropertyId) => parsePropertyId(propertyId).type !== 'file',
  },
  {
    type: 'property',
    key: 'endDateProperty',
    displayName: 'End date property',
    placeholder: 'Optional end date',
    filter: (propertyId: BasesPropertyId) => parsePropertyId(propertyId).type !== 'file',
  },
  {
    type: 'property',
    key: 'titleProperty',
    displayName: 'Event title',
    default: 'file.name',
  },
  {
    type: 'dropdown',
    key: 'weekStart',
    displayName: 'Week starts on',
    default: 'monday',
    options: { monday: 'Monday', sunday: 'Sunday' },
  },
];

interface CalendarEvent {
  entry: BasesEntry;
  start: Date;
  end: Date;
}

export class CalendarView extends AtelierBaseView {
  type = CALENDAR_VIEW_ID;
  private monthCursor = startOfMonth(new Date());
  private agendaMode = false;

  constructor(controller: QueryController, parentEl: HTMLElement) {
    super(controller, parentEl);
  }

  onDataUpdated(): void {
    const shell = this.beginRender('ba-calendar-view');

    this.createToolbarButton(shell.actions, '‹', 'Previous month', () => {
      this.monthCursor = new Date(this.monthCursor.getFullYear(), this.monthCursor.getMonth() - 1, 1);
      this.onDataUpdated();
    });

    shell.actions.createSpan({
      cls: 'ba-toolbar-title',
      text: formatMonth(this.monthCursor),
    });

    this.createToolbarButton(shell.actions, 'Today', 'Go to today', () => {
      this.monthCursor = startOfMonth(new Date());
      this.agendaMode = false;
      this.onDataUpdated();
    });

    this.createToolbarButton(shell.actions, '›', 'Next month', () => {
      this.monthCursor = new Date(this.monthCursor.getFullYear(), this.monthCursor.getMonth() + 1, 1);
      this.onDataUpdated();
    });

    this.createToolbarButton(shell.actions, this.agendaMode ? 'Month' : 'Agenda', 'Toggle agenda view', () => {
      this.agendaMode = !this.agendaMode;
      this.onDataUpdated();
    });

    this.renderContent();
  }

  protected renderContent(): void {
    const content = this.contentEl;
    content.empty();

    const dateProperty = this.resolveDateProperty();
    if (!dateProperty) {
      this.createEmptyState(
        content,
        'Choose a date property',
        'Open the view options and select the note property that contains each item’s date.',
      );
      return;
    }

    const endDateProperty = this.config.getAsPropertyId('endDateProperty');
    const properties = this.data.properties;
    const events = this.data.data
      .filter((entry) => this.matchesSearch(entry, properties))
      .map((entry) => this.toCalendarEvent(entry, dateProperty, endDateProperty))
      .filter((event): event is CalendarEvent => event !== null);

    if (this.agendaMode) {
      this.renderAgenda(content, events);
    } else {
      this.renderMonth(content, events, dateProperty, endDateProperty);
    }

    const undatedCount = this.data.data.filter((entry) => !this.getValueText(entry, dateProperty).trim()).length;
    if (undatedCount > 0) {
      content.createDiv({
        cls: 'ba-calendar-footnote',
        text: undatedCount + (undatedCount === 1 ? ' note has no date' : ' notes have no date'),
      });
    }
  }

  private resolveDateProperty(): BasesPropertyId | null {
    const configured = this.config.getAsPropertyId('dateProperty');
    if (configured) return configured;

    return this.allProperties.find((propertyId) => {
      const name = parsePropertyId(propertyId).name.toLowerCase();
      return /date|due|deadline|start/.test(name);
    }) ?? null;
  }

  private toCalendarEvent(
    entry: BasesEntry,
    dateProperty: BasesPropertyId,
    endDateProperty: BasesPropertyId | null,
  ): CalendarEvent | null {
    const start = parseDateValue(this.getValueText(entry, dateProperty));
    if (!start) return null;

    const parsedEnd = endDateProperty ? parseDateValue(this.getValueText(entry, endDateProperty)) : null;
    const end = parsedEnd && parsedEnd >= start ? parsedEnd : start;
    return { entry, start, end };
  }

  private getEventTitle(entry: BasesEntry): string {
    const titleProperty = this.config.getAsPropertyId('titleProperty');
    if (titleProperty) {
      const title = this.getValueText(entry, titleProperty).trim();
      if (title) return title;
    }
    return entry.file.basename;
  }

  private renderMonth(
    content: HTMLElement,
    events: CalendarEvent[],
    dateProperty: BasesPropertyId,
    endDateProperty: BasesPropertyId | null,
  ): void {
    const weekStartValue = this.config.get('weekStart');
    const weekStart = typeof weekStartValue === 'string' ? weekStartValue : 'monday';
    const startIndex = weekStart === 'sunday' ? 0 : 1;
    const firstDay = startOfMonth(this.monthCursor);
    const offset = (firstDay.getDay() - startIndex + 7) % 7;
    const gridStart = addDays(firstDay, -offset);

    const weekdays = content.createDiv('ba-calendar-weekdays');
    for (let index = 0; index < 7; index++) {
      const day = addDays(gridStart, index);
      weekdays.createDiv({ cls: 'ba-weekday', text: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(day) });
    }

    const grid = content.createDiv('ba-calendar-grid');
    const todayKey = toDateKey(new Date());
    const dateInfo = parsePropertyId(dateProperty);
    const canReschedule = dateInfo.type === 'note';

    for (let index = 0; index < 42; index++) {
      const day = addDays(gridStart, index);
      const dayKey = toDateKey(day);
      const cell = grid.createDiv('ba-day-cell');
      if (day.getMonth() !== this.monthCursor.getMonth()) cell.addClass('is-outside-month');
      if (dayKey === todayKey) cell.addClass('is-today');

      const header = cell.createDiv('ba-day-header');
      header.createSpan({ cls: 'ba-day-number', text: String(day.getDate()) });

      if (canReschedule) {
        const addButton = header.createEl('button', {
          cls: 'ba-day-add',
          text: '+',
          attr: { type: 'button', 'aria-label': 'Create note for ' + dayKey, title: 'Create note' },
        });
        addButton.addEventListener('click', (event) => {
          event.stopPropagation();
          void this.createNoteForDay(dateProperty, dayKey);
        });
      }

      cell.addEventListener('dragover', (event) => event.preventDefault());
      cell.addEventListener('drop', (event: DragEvent) => {
        event.preventDefault();
        const path = event.dataTransfer?.getData('text/plain');
        if (!path) return;
        const calendarEvent = events.find((item) => item.entry.file.path === path);
        if (calendarEvent) void this.rescheduleEvent(calendarEvent, day, dateProperty, endDateProperty);
      });

      const dayEvents = events.filter((item) => {
        const startKey = toDateKey(item.start);
        const endKey = toDateKey(item.end);
        return dayKey >= startKey && dayKey <= endKey;
      });

      const eventList = cell.createDiv('ba-day-events');
      dayEvents.slice(0, 3).forEach((item) => {
        const chip = eventList.createEl('button', {
          cls: 'ba-calendar-event',
          text: this.getEventTitle(item.entry),
          attr: { type: 'button', title: item.entry.file.path },
        });
        chip.addClass('ba-event-' + (dateInfo.type === 'note' ? 'movable' : 'static'));
        chip.draggable = canReschedule;
        chip.addEventListener('click', (event) => {
          event.stopPropagation();
          this.openEntry(item.entry);
        });
        chip.addEventListener('dragstart', (event: DragEvent) => {
          event.dataTransfer?.setData('text/plain', item.entry.file.path);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
        });
      });

      if (dayEvents.length > 3) {
        eventList.createDiv({ cls: 'ba-more-events', text: '+' + (dayEvents.length - 3) + ' more' });
      }
    }
  }

  private renderAgenda(content: HTMLElement, events: CalendarEvent[]): void {
    const sorted = [...events].sort((left, right) => left.start.getTime() - right.start.getTime());
    if (sorted.length === 0) {
      this.createEmptyState(content, 'No dated notes', 'Notes matching this Base will appear here when their date property is set.');
      return;
    }

    const list = content.createDiv('ba-agenda-list');
    sorted.forEach((item) => {
      const row = list.createDiv('ba-agenda-item');
      row.createDiv({ cls: 'ba-agenda-date', text: formatDay(item.start, { weekday: 'short', month: 'short', day: 'numeric' }) });
      row.createDiv({ cls: 'ba-agenda-title', text: this.getEventTitle(item.entry) });
      row.createDiv({ cls: 'ba-agenda-path', text: item.entry.file.path });
      row.addEventListener('click', () => this.openEntry(item.entry));
    });
  }

  private async createNoteForDay(dateProperty: BasesPropertyId, dateKey: string): Promise<void> {
    const property = parsePropertyId(dateProperty);
    if (property.type !== 'note') {
      new Notice('Choose a note-backed date property to create dated notes.');
      return;
    }

    try {
      await this.createFileForView(undefined, (frontmatter) => {
        const fields = frontmatter as Record<string, unknown>;
        fields[property.name] = dateKey;
      });
    } catch (error) {
      console.error('[Bases Atelier] Failed to create note', error);
      new Notice('Could not create a note for this date.');
    }
  }

  private async rescheduleEvent(
    event: CalendarEvent,
    targetDate: Date,
    dateProperty: BasesPropertyId,
    endDateProperty: BasesPropertyId | null,
  ): Promise<void> {
    const startProperty = parsePropertyId(dateProperty);
    if (startProperty.type !== 'note') {
      new Notice('Only note-backed date properties can be rescheduled.');
      return;
    }

    const endProperty = endDateProperty ? parsePropertyId(endDateProperty) : null;
    const duration = Math.max(0, daysBetween(event.start, event.end));
    const nextStart = toDateKey(targetDate);
    const nextEnd = toDateKey(addDays(targetDate, duration));

    try {
      await this.app.fileManager.processFrontMatter(event.entry.file, (frontmatter) => {
        const fields = frontmatter as Record<string, unknown>;
        fields[startProperty.name] = preserveTime(fields[startProperty.name], nextStart);
        if (duration > 0 && endProperty?.type === 'note') {
          fields[endProperty.name] = preserveTime(fields[endProperty.name], nextEnd);
        }
      });
    } catch (error) {
      console.error('[Bases Atelier] Failed to reschedule note', error);
      new Notice('Could not update the date property.');
    }
  }
}
