import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WidgetType, WidgetView } from '@integralways/dashboards';

/** The heading's text, or '' when none is set. */
function headingText(settings: Record<string, unknown>): string {
  return typeof settings['text'] === 'string' ? settings['text'].trim() : '';
}

/**
 * The demo's own widget type: a section heading, optionally with the dashboard's period beside it. It shows a
 * project's widget with its own settings editor, and one that reads the dashboard's filters.
 */
@Component({
  selector: 'demo-heading-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './heading-widget.html',
  styleUrl: './heading-widget.scss',
})
export class HeadingWidget {
  readonly view = input.required<WidgetView>();
  protected readonly text = computed(() => headingText(this.view().settings));
  protected readonly period = computed(() => {
    if (!this.view().settings['showPeriod']) {
      return '';
    }
    const p = this.view().filters.period;
    const ar = this.view().language === 'ar';
    if ('last' in p) {
      return ar ? `آخر ${p.last} ${{ hour: 'ساعة', day: 'يوم', week: 'أسبوع', month: 'شهر' }[p.unit]}` : `Last ${p.last} ${p.unit}${p.last === 1 ? '' : 's'}`;
    }
    return `${p.from.slice(0, 10)} – ${p.to.slice(0, 10)}`;
  });
}

/** Its settings editor in the builder: the text, and whether to show the period. */
@Component({
  selector: 'demo-heading-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './heading-editor.html',
  styleUrl: './heading-widget.scss',
})
export class HeadingEditor {
  readonly settings = input.required<Record<string, unknown>>();
  readonly change = input.required<(settings: Record<string, unknown>) => void>();
  readonly language = input.required<string>();
  protected readonly ar = computed(() => this.language() === 'ar');

  protected set(name: string, value: unknown): void {
    this.change()({ ...this.settings(), [name]: value });
  }

  protected text(): string {
    return headingText(this.settings());
  }
}

export const HEADING_WIDGET: WidgetType = {
  type: 'heading',
  label: { en: 'Heading', ar: 'عنوان' },
  description: { en: 'A section title (the demo’s own widget type).', ar: 'عنوان قسم (نوع عنصر خاص بالعرض التجريبي).' },
  icon: 'M6 4v16M18 4v16M6 12h12',
  component: HeadingWidget,
  editor: HeadingEditor,
  ready: (settings) => headingText(settings) !== '',
  defaultSize: { w: 12, h: 1 },
  minSize: { w: 3, h: 1 },
  needsData: false,
};
