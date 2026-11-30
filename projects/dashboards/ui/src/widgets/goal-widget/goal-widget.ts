import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WidgetView } from '@integralways/dashboards';
import { DashI18n } from '../../i18n/dash-i18n';

/** A goal's target from the widget's settings: a positive number, or null when none is set. */
export function goalTarget(settings: Record<string, unknown>): number | null {
  const target = Number(settings['target']);
  return Number.isFinite(target) && target > 0 ? target : null;
}

/**
 * One figure against a target the widget keeps (settings: {@code target}, {@code unit}): a bar of the way there and
 * the progress in words ("62% of the goal of 1,000", "Goal reached"), never by colour alone.
 */
@Component({
  selector: 'dash-goal-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goal-widget.html',
  styleUrl: './goal-widget.scss',
})
export class GoalWidget {
  readonly view = input.required<WidgetView>();
  protected readonly i18n = inject(DashI18n);

  protected readonly value = computed(() => {
    const r = this.view().result;
    return r?.kind === 'number' ? r.value : null;
  });
  protected readonly target = computed(() => goalTarget(this.view().settings));
  protected readonly unit = computed(() => {
    const unit = this.view().settings['unit'];
    return typeof unit === 'string' ? unit : '';
  });
  /** How far along, 0 and up (1 is the goal). */
  protected readonly progress = computed(() => {
    const value = this.value();
    const target = this.target();
    return value === null || target === null ? 0 : Math.max(0, value / target);
  });
  protected readonly reached = computed(() => this.progress() >= 1);

  protected readonly words = computed(() => {
    const target = this.target();
    if (target === null) {
      return this.i18n.t('goal.noTarget');
    }
    const goal = this.i18n.number(target) + (this.unit() ? ` ${this.unit()}` : '');
    return this.reached()
      ? this.i18n.t('goal.reached').replace('{goal}', goal)
      : this.i18n.t('goal.progress')
          .replace('{percent}', this.i18n.number(this.progress(), { style: 'percent', maximumFractionDigits: 0 }))
          .replace('{goal}', goal);
  });
}
