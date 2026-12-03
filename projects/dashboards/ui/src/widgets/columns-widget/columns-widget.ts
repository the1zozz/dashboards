import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { Chart, ChartSpec } from '../../chart/chart';

/**
 * A bar for each day, week or month. Split by a field, each bar is stacked from the largest values (the parts of the
 * whole); compared with the previous period, the two bars stand side by side.
 */
@Component({
  selector: 'dash-columns-widget',
  imports: [Chart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './columns-widget.html',
  styleUrl: './columns-widget.scss',
})
export class ColumnsWidget {
  readonly view = input.required<WidgetView>();

  protected readonly spec = computed<ChartSpec | null>(() => {
    const r = this.view().result;
    if (r?.kind !== 'series') {
      return null;
    }
    return { kind: 'bar', buckets: r.buckets, series: r.series, stacked: !!this.view().query?.by };
  });
}
