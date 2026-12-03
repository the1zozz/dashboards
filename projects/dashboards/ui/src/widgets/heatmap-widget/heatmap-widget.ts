import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { DashI18n } from '../../i18n/dash-i18n';

/** One square: its day and hour, the value, and how strong its colour is (0 to 1 of the busiest hour). */
interface Cell {
  hour: number;
  value: number;
  level: number;
  label: string;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/**
 * When things happen over a typical week: a row per day (from the day the reader's week starts on) and a column per
 * hour, in the reader's own time zone. One colour, light to dark, for few to many; the busiest hour is named in words,
 * so the reading never depends on colour alone. Reads a {@code series} result: buckets '0' to '23', one series per day
 * named '1' (Monday) to '7' (Sunday).
 */
@Component({
  selector: 'dash-heatmap-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './heatmap-widget.html',
  styleUrl: './heatmap-widget.scss',
})
export class HeatmapWidget {
  readonly view = input.required<WidgetView>();
  protected readonly i18n = inject(DashI18n);

  /** Hour labels every three hours, each over the three columns it starts. */
  protected readonly hourLabels = computed(() => {
    this.i18n.language();
    return HOURS.filter((h) => h % 3 === 0).map((h) => ({ hour: h, label: this.i18n.hour(h) }));
  });

  protected readonly grid = computed(() => {
    const r = this.view().result;
    if (r?.kind !== 'series') {
      return null;
    }
    const byDay = new Map(r.series.map((s) => [Number(s.name), s.values]));
    const hourAt = r.buckets.map((b) => Number(b));
    const max = Math.max(0, ...r.series.flatMap((s) => s.values));
    const first = this.i18n.firstDay();
    let busiest: { day: number; hour: number; value: number } | null = null;
    const rows = Array.from({ length: 7 }, (_, i) => {
      const day = ((first - 1 + i) % 7) + 1;
      const values = byDay.get(day) ?? [];
      const long = this.i18n.weekday(day, 'long');
      const cells: Cell[] = HOURS.map((hour) => {
        const at = hourAt.indexOf(hour);
        const value = at >= 0 ? (values[at] ?? 0) : 0;
        if (value > 0 && (!busiest || value > busiest.value)) {
          busiest = { day, hour, value };
        }
        return { hour, value, level: max > 0 ? value / max : 0,
          label: this.i18n.t('heatmap.cell', { day: long, hour: this.i18n.hour(hour), value: this.i18n.number(value) }) };
      });
      return { day, name: this.i18n.weekday(day), cells };
    });
    const top = busiest as { day: number; hour: number; value: number } | null;
    return {
      rows,
      busiest: top ? this.i18n.t('heatmap.busiest', { when: `${this.i18n.weekday(top.day, 'long')} ${this.i18n.hour(top.hour)}` }) : null,
    };
  });

  /** The square's colour strength: none for nothing, then from a faint tint up to the full colour. */
  protected strength(level: number): string {
    return level <= 0 ? '0%' : `${Math.round(12 + level * 88)}%`;
  }
}
