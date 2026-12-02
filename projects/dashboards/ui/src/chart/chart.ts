import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  NgZone,
  viewChild,
} from '@angular/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { ECharts, EChartsCoreOption, init, use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { DashI18n } from '../i18n/dash-i18n';

use([LineChart, BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

/** What a chart shows: one or more series over the same buckets (times or field values). */
export interface ChartSpec {
  /** A donut shows the first series as shares of a ring, one slice per bucket. */
  kind: 'line' | 'bar' | 'donut';
  buckets: string[];
  series: { name: string; values: number[] }[];
  /** Bars grow sideways, longest first (a breakdown). */
  horizontal?: boolean;
  /** A donut's last bucket is everything else, drawn in the muted colour so no colour stands for two things. */
  other?: boolean;
  /** Bars of several series sit on one another (the parts of one whole), with a 2px surface gap between them. */
  stacked?: boolean;
}

/**
 * An ECharts chart that follows the page: colours from the package's CSS variables (so light and dark and the
 * project's theme), right-to-left in Arabic, digits in the page's language, and its size from the widget it sits in.
 */
@Component({
  selector: 'dash-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chart.html',
  styleUrl: './chart.scss',
})
export class Chart {
  readonly spec = input.required<ChartSpec>();
  /** Spoken by screen readers in place of the canvas. */
  readonly label = input.required<string>();

  private readonly i18n = inject(DashI18n);
  private readonly zone = inject(NgZone);
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private chart: ECharts | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.canvas().nativeElement;
      this.chart = this.zone.runOutsideAngular(() => init(element, undefined, { renderer: 'canvas' }));
      this.draw();
      const resize = new ResizeObserver(() => this.zone.runOutsideAngular(() => this.chart?.resize()));
      resize.observe(element);
      // A theme switch changes the CSS variables, not an input: redraw when the page's theme attributes change.
      const theme = new MutationObserver(() => this.draw());
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'dir', 'lang'] });
      destroyRef.onDestroy(() => {
        resize.disconnect();
        theme.disconnect();
        this.chart?.dispose();
        this.chart = null;
      });
    });
    effect(() => {
      this.spec();
      this.i18n.language();
      this.draw();
    });
  }

  private draw(): void {
    if (!this.chart) {
      return;
    }
    const options = this.options(this.spec());
    this.zone.runOutsideAngular(() => this.chart?.setOption(options, { notMerge: true }));
  }

  private options(spec: ChartSpec): EChartsCoreOption {
    const style = getComputedStyle(this.canvas().nativeElement);
    const token = (name: string) => style.getPropertyValue(name).trim();
    const rtl = this.i18n.dir() === 'rtl';
    const ink = token('--dash-muted');
    const line = token('--dash-line');
    const font = { color: ink, fontFamily: token('--dash-font'), fontSize: 12 };
    const formatNumber = (v: number) => this.i18n.number(v, { notation: 'compact' });
    const colors = [1, 2, 3, 4].map((n) => token(`--dash-chart-${n}`));
    if (spec.kind === 'donut') {
      return this.donut(spec, colors, token, font);
    }
    const categories = { type: 'category', data: spec.buckets, inverse: rtl && !spec.horizontal, axisLabel: font,
      axisLine: { lineStyle: { color: line } }, axisTick: { show: false } };
    // A line's last point sits on the plot's edge, its label centred under it: leave room for half of that label on that
    // side (the right, or the left in Arabic), or a long one ("25 Nov, 14:00") is cut off.
    const edge = spec.kind === 'line' && !spec.horizontal ? Math.ceil(textWidth(spec.buckets.at(-1) ?? '', font) / 2) : 0;
    const sides = { left: rtl ? Math.max(8, edge) : 8, right: rtl ? 8 : Math.max(8, edge) };
    const values = { type: 'value', axisLabel: { ...font, formatter: formatNumber }, splitLine: { lineStyle: { color: line } },
      position: rtl ? 'right' : 'left', inverse: rtl && !!spec.horizontal };
    return {
      color: colors,
      textStyle: font,
      animation: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      grid: { top: spec.series.length > 1 ? 32 : 12, bottom: 8, ...sides, containLabel: true },
      legend: spec.series.length > 1 ? { top: 0, textStyle: font, icon: 'roundRect', itemWidth: 10, itemHeight: 10 } : undefined,
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => this.i18n.number(v), textStyle: { fontFamily: font.fontFamily },
        backgroundColor: token('--dash-surface'), borderColor: line },
      xAxis: spec.horizontal ? values : categories,
      // A long bar label (an id, a hashed value) is cut short, so the bars keep their room; the tooltip shows it whole.
      yAxis: spec.horizontal
        ? { ...categories, inverse: true, position: rtl ? 'right' : 'left', axisLabel: { ...font, width: 140, overflow: 'truncate' } }
        : values,
      series: spec.series.map((s, i) => spec.kind === 'line'
        ? { type: 'line', name: s.name, data: s.values, showSymbol: spec.buckets.length <= 31, symbolSize: 8,
            lineStyle: { width: 2 }, smooth: false }
        : spec.stacked
          // Stacked: only the top part is rounded, and each part is ringed in the surface colour so they stay apart.
          ? { type: 'bar', name: s.name, data: s.values, barMaxWidth: 28, stack: 'total',
              itemStyle: { borderRadius: i === spec.series.length - 1 ? [4, 4, 0, 0] : 0, borderColor: token('--dash-surface'), borderWidth: 1 } }
          : { type: 'bar', name: s.name, data: s.values, barMaxWidth: 28,
              itemStyle: { borderRadius: spec.horizontal ? (rtl ? [4, 0, 0, 4] : [0, 4, 4, 0]) : [4, 4, 0, 0] } }),
    };
  }

  /** A ring of shares: slices start at the top and go clockwise, with a 2px gap in the surface colour between them. */
  private donut(spec: ChartSpec, colors: string[], token: (name: string) => string,
                font: { color: string; fontFamily: string; fontSize: number }): EChartsCoreOption {
    const values = spec.series[0]?.values ?? [];
    const last = spec.buckets.length - 1;
    return {
      textStyle: font,
      animation: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      tooltip: { trigger: 'item', textStyle: { fontFamily: font.fontFamily }, backgroundColor: token('--dash-surface'),
        borderColor: token('--dash-line'),
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${escapeHtml(p.name)}: ${this.i18n.number(p.value)} (${this.i18n.number(p.percent / 100, { style: 'percent', maximumFractionDigits: 1 })})` },
      series: [{
        type: 'pie', radius: ['58%', '88%'], center: ['50%', '50%'], label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: token('--dash-surface'), borderWidth: 2 },
        emphasis: { scale: false },
        data: spec.buckets.map((name, i) => ({ name, value: values[i] ?? 0,
          itemStyle: { color: spec.other && i === last ? token('--dash-muted') : colors[i % colors.length] } })),
      }],
    };
  }
}

let measure: CanvasRenderingContext2D | null = null;

/** How wide {@code text} is drawn in {@code font}, in pixels (0 where there is no canvas to measure with). */
function textWidth(text: string, font: { fontFamily: string; fontSize: number }): number {
  measure ??= document.createElement('canvas').getContext('2d');
  if (!measure) {
    return 0;
  }
  measure.font = `${font.fontSize}px ${font.fontFamily || 'sans-serif'}`;
  return measure.measureText(text).width;
}

/** Text for the tooltip's HTML: a field value may hold anything. */
function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
