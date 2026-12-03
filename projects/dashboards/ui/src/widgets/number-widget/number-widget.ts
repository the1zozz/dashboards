import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { DashI18n } from '../../i18n/dash-i18n';

/**
 * One figure, and how it changed against the previous period. Settings: {@code unit} (shown after the figure) and
 * {@code higherIsBetter} (false for things like errors: a rise is then shown as bad). The change is said in words and
 * with an arrow, never by colour alone. When the query asks for a sparkline, a small line under the figure shows the
 * values over the period (oldest at the start of the reading direction).
 */
@Component({
  selector: 'dash-number-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './number-widget.html',
  styleUrl: './number-widget.scss',
})
export class NumberWidget {
  readonly view = input.required<WidgetView>();
  protected readonly i18n = inject(DashI18n);

  protected readonly value = computed(() => {
    const r = this.view().result;
    return r?.kind === 'number' ? r : null;
  });
  protected readonly unit = computed(() => {
    const unit = this.view().settings['unit'];
    return typeof unit === 'string' ? unit : '';
  });
  protected readonly change = computed(() => {
    const v = this.value();
    return v ? this.i18n.change(v.value, v.previous) : null;
  });
  /** 'good', 'bad' or 'flat', from the direction and whether higher is better. */
  protected readonly tone = computed(() => {
    const v = this.value();
    if (!v || v.previous === undefined || v.value === v.previous) {
      return 'flat';
    }
    const up = v.value > v.previous;
    return up === (this.view().settings['higherIsBetter'] !== false) ? 'good' : 'bad';
  });
  /**
   * The values over time as an SVG path in a 100×32 box (stretched to the widget's width), when the widget asks for
   * them and there are at least two. It shows the shape, not the size: the period's lowest value sits near the bottom
   * and its highest near the top (the figure above says the size); a flat line sits in the middle.
   */
  protected readonly sparkline = computed(() => {
    const trend = this.value()?.trend;
    if (!trend || trend.length < 2) {
      return null;
    }
    const max = Math.max(...trend);
    const min = Math.min(...trend);
    const span = max - min;
    const points = trend.map((v, i) => {
      const x = (i / (trend.length - 1)) * 100;
      const y = span === 0 ? 16 : 28 - ((v - min) / span) * 24;
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    });
    return { line: `M${points.join('L')}`, area: `M0 32L${points.join('L')}L100 32Z` };
  });
  protected readonly up = computed(() => {
    const v = this.value();
    return !!v && v.previous !== undefined && v.value > v.previous;
  });
}
