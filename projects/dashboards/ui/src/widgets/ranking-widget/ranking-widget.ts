import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { DashI18n } from '../../i18n/dash-i18n';

interface Row {
  rank: number;
  name: string;
  value: number;
  /** The bar's length, against the largest value. */
  width: number;
  /** "+12%" against the previous period, when the dashboard compares and the value was there before. */
  change: string | null;
}

/**
 * The largest values first, one row each: its rank, its name, a bar against the largest, the figure, and how it
 * changed when the dashboard compares periods. Long names are cut short, whole on hover.
 */
@Component({
  selector: 'dash-ranking-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ranking-widget.html',
  styleUrl: './ranking-widget.scss',
})
export class RankingWidget {
  readonly view = input.required<WidgetView>();
  protected readonly i18n = inject(DashI18n);

  protected readonly rows = computed<Row[]>(() => {
    const r = this.view().result;
    if (r?.kind !== 'series' || r.series.length === 0) {
      return [];
    }
    const [current, previous] = r.series;
    const rows = r.buckets.map((name, i) => ({ name, value: current.values[i] ?? 0, before: previous?.values[i] }))
      .sort((a, b) => b.value - a.value);
    const top = Math.max(...rows.map((row) => row.value), 0);
    return rows.map((row, i) => ({
      rank: i + 1,
      name: row.name,
      value: row.value,
      width: top > 0 ? Math.max(row.value / top, 0) : 0,
      change: this.i18n.change(row.value, row.before),
    }));
  });
  /** Whether any row has a change: then every row keeps the column, so the bars line up. */
  protected readonly compared = computed(() => this.rows().some((row) => row.change !== null));
}
