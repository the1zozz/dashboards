import { inject, Injectable } from '@angular/core';
import { EXTRA_WIDGETS, WidgetType } from '@integralways/dashboards';
import { BreakdownWidget } from './breakdown-widget/breakdown-widget';
import { ColumnsWidget } from './columns-widget/columns-widget';
import { GoalWidget } from './goal-widget/goal-widget';
import { HeatmapWidget } from './heatmap-widget/heatmap-widget';
import { NoteWidget } from './note-widget/note-widget';
import { NumberWidget } from './number-widget/number-widget';
import { RankingWidget } from './ranking-widget/ranking-widget';
import { ShareWidget } from './share-widget/share-widget';
import { TableWidget } from './table-widget/table-widget';
import { TrendWidget } from './trend-widget/trend-widget';

/** 24×24 icon paths (stroke) for the add-widget drawer. */
const ICONS = {
  number: 'M10 4L8 20M16 4l-2 16M4 9h16M4 15h16',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  breakdown: 'M5 20V10M12 20V4M19 20v-7',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  note: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5',
  goal: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12 12h.01',
  share: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.5A9 9 0 0 1 20.5 9H15z',
  ranking: 'M4 6h16M4 12h11M4 18h6',
  columns: 'M4 20h16M6 20v-6M10 20V8M14 20v-9M18 20V5',
  heatmap: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z',
};

/** The widget types the package draws itself. */
export const BUILT_IN_WIDGETS: WidgetType[] = [
  { type: 'number', label: 'type.number', description: 'type.number.text', icon: ICONS.number, component: NumberWidget,
    defaultSize: { w: 3, h: 2 }, minSize: { w: 2, h: 2 }, needsData: true },
  { type: 'goal', label: 'type.goal', description: 'type.goal.text', icon: ICONS.goal, component: GoalWidget,
    defaultSize: { w: 3, h: 2 }, minSize: { w: 2, h: 2 }, needsData: true },
  { type: 'trend', label: 'type.trend', description: 'type.trend.text', icon: ICONS.trend, component: TrendWidget,
    defaultSize: { w: 6, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'columns', label: 'type.columns', description: 'type.columns.text', icon: ICONS.columns, component: ColumnsWidget,
    defaultSize: { w: 6, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'breakdown', label: 'type.breakdown', description: 'type.breakdown.text', icon: ICONS.breakdown,
    component: BreakdownWidget, defaultSize: { w: 4, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'share', label: 'type.share', description: 'type.share.text', icon: ICONS.share, component: ShareWidget,
    defaultSize: { w: 4, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'ranking', label: 'type.ranking', description: 'type.ranking.text', icon: ICONS.ranking, component: RankingWidget,
    defaultSize: { w: 4, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'heatmap', label: 'type.heatmap', description: 'type.heatmap.text', icon: ICONS.heatmap, component: HeatmapWidget,
    defaultSize: { w: 6, h: 4 }, minSize: { w: 4, h: 3 }, needsData: true },
  { type: 'table', label: 'type.table', description: 'type.table.text', icon: ICONS.table, component: TableWidget,
    defaultSize: { w: 6, h: 4 }, minSize: { w: 3, h: 3 }, needsData: true },
  { type: 'note', label: 'type.note', description: 'type.note.text', icon: ICONS.note, component: NoteWidget,
    defaultSize: { w: 4, h: 2 }, minSize: { w: 2, h: 1 }, needsData: false },
];

/** The built-in widget types and the project's own; a project's type with a built-in name replaces it. */
@Injectable({ providedIn: 'root' })
export class WidgetRegistry {
  private readonly types = new Map<string, WidgetType>();

  constructor() {
    for (const t of [...BUILT_IN_WIDGETS, ...(inject(EXTRA_WIDGETS, { optional: true }) ?? [])]) {
      this.types.set(t.type, t);
    }
  }

  get(type: string): WidgetType | undefined {
    return this.types.get(type);
  }

  all(): WidgetType[] {
    return [...this.types.values()];
  }
}
