import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { Chart, ChartSpec } from '../../chart/chart';
import { DashI18n } from '../../i18n/dash-i18n';

/** Slices with a colour of their own; the rest are one "Other" slice. */
const SLICES = 4;

interface Slice {
  name: string;
  value: number;
  share: number;
  /** The slice's colour: a chart colour, or the muted one for "Other". */
  color: string;
}

/**
 * Shares of a whole: a donut of the largest values, the rest folded into "Other", the total in the middle, and a
 * legend that says each value and its share in words (never colour alone).
 */
@Component({
  selector: 'dash-share-widget',
  imports: [Chart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share-widget.html',
  styleUrl: './share-widget.scss',
})
export class ShareWidget {
  readonly view = input.required<WidgetView>();
  protected readonly i18n = inject(DashI18n);

  protected readonly slices = computed<Slice[]>(() => {
    const r = this.view().result;
    if (r?.kind !== 'series' || r.series.length === 0) {
      return [];
    }
    const rows = r.buckets.map((name, i) => ({ name, value: r.series[0].values[i] ?? 0 }))
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    if (total === 0) {
      return [];
    }
    const share = (value: number) => value / total;
    const slices: Slice[] = rows.slice(0, SLICES)
      .map((row, i) => ({ ...row, share: share(row.value), color: `var(--dash-chart-${i + 1})` }));
    const rest = rows.slice(SLICES);
    if (rest.length) {
      // One value left keeps its name; more become "Other". Either way in the muted colour: four colours, never reused.
      const value = rest.reduce((sum, row) => sum + row.value, 0);
      const name = rest.length === 1 ? rest[0].name : this.i18n.t('widget.other');
      slices.push({ name, value, share: share(value), color: 'var(--dash-muted)' });
    }
    return slices;
  });

  protected readonly total = computed(() => this.slices().reduce((sum, s) => sum + s.value, 0));

  protected readonly spec = computed<ChartSpec | null>(() => {
    const slices = this.slices();
    if (!slices.length) {
      return null;
    }
    return {
      kind: 'donut',
      buckets: slices.map((s) => s.name),
      series: [{ name: this.view().title, values: slices.map((s) => s.value) }],
      other: slices.at(-1)!.color === 'var(--dash-muted)',
    };
  });

  protected percent(share: number): string {
    return this.i18n.number(share, { style: 'percent', maximumFractionDigits: share < 0.1 ? 1 : 0 });
  }
}
