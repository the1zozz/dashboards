import { computed, EnvironmentInjector, inject, Injectable, runInInjectionContext } from '@angular/core';
import { Condition, DASHBOARD_LANGUAGE, Field, LocalText, Period } from '@integralways/dashboards';
import { LAST_PERIOD, Language, MESSAGES, MessageKey } from './messages';

/**
 * The language the package shows, followed live: when the project's language function reads a signal, a language
 * switch re-renders the dashboards. Unknown languages fall back to English.
 */
@Injectable({ providedIn: 'root' })
export class DashI18n {
  private readonly source = inject(DASHBOARD_LANGUAGE, { optional: true }) ?? (() => 'en');
  private readonly injector = inject(EnvironmentInjector);

  /** The project's language function runs in its injector, so it may use inject(): () => inject(MyLanguage).current(). */
  readonly language = computed<Language>(() => (runInInjectionContext(this.injector, this.source) === 'ar' ? 'ar' : 'en'));
  readonly dir = computed<'ltr' | 'rtl'>(() => (this.language() === 'ar' ? 'rtl' : 'ltr'));
  /** Arabic with Arabic-Indic digits, as the rest of an Arabic page. */
  private readonly locale = computed(() => (this.language() === 'ar' ? 'ar-EG' : 'en-US'));

  /**
   * The text for {@link key}, with {name} placeholders filled from {@link params}. A widget type's own label (not a
   * package key) is returned as it is, or in the reader's language when it has one text per language.
   */
  t(key: MessageKey | string | LocalText, params?: Record<string, string | number>): string {
    const messages = MESSAGES[this.language()] as Record<string, string>;
    const text = typeof key === 'string' ? (messages[key] ?? key) : (key[this.language()] ?? key.en);
    return params ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? String(params[name]) : all)) : text;
  }

  number(value: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 2, ...options }).format(value);
  }

  /** A day of the week, 1 (Monday) to 7 (Sunday), by name: short ("Tue") or long ("Tuesday"). */
  weekday(day: number, style: 'short' | 'long' = 'short'): string {
    // 1 January 2024 was a Monday.
    return new Intl.DateTimeFormat(this.locale(), { weekday: style, timeZone: 'UTC' }).format(Date.UTC(2024, 0, day));
  }

  /** An hour of the day, 0 to 23, as the reader's clock writes it ("3 PM", "15"). */
  hour(hour: number): string {
    return new Intl.DateTimeFormat(this.locale(), { hour: 'numeric', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1, hour));
  }

  /** The day a week starts on where the reader is, 1 (Monday) to 7 (Sunday): Saturday in Arabic, Sunday in English. */
  firstDay(): number {
    try {
      const locale = new Intl.Locale(this.locale()) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
      return locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay ?? 1;
    } catch {
      return 1;
    }
  }

  /** A period in words: "Last 7 days", or the dates it covers ("1–7 Nov 2026"), both days included. */
  period(period: Period): string {
    if ('last' in period) {
      const forms = LAST_PERIOD[this.language()][period.unit];
      const form = new Intl.PluralRules(this.locale()).select(period.last);
      return (forms[form] ?? forms.other).replace('{n}', this.number(period.last));
    }
    const from = new Date(period.from);
    // The period ends at the start of the day after its last day.
    const last = new Date(Math.max(from.getTime(), Date.parse(period.to) - 1));
    const format = new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    return format.formatRange(from, last);
  }

  /** A condition in words, with the field's label when the catalog has one: "Country is EG". */
  condition(condition: Condition, fields: Field[] = []): string {
    const field = fields.find((f) => f.name === condition.field);
    const value = Array.isArray(condition.value) ? condition.value.join(', ') : condition.value;
    const shown = field?.type === 'boolean' ? this.t(value === 'true' || value === 1 ? 'filters.yes' : 'filters.no')
      : typeof value === 'number' ? this.number(value) : value;
    return `${field?.label ?? condition.field} ${this.t('op.' + condition.op)} ${shown}`;
  }

  /** How long ago, in words ("3 days ago", "yesterday"); the exact date and time is {@link dateTime}. */
  ago(iso: string, now: number = Date.now()): string {
    const seconds = (Date.parse(iso) - now) / 1000;
    const steps: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 7], ['week', 4.35], ['month', 12]];
    let value = seconds;
    let unit: Intl.RelativeTimeFormatUnit = 'year';
    for (const [name, size] of steps) {
      if (Math.abs(value) < size) {
        unit = name;
        break;
      }
      value /= size;
    }
    const format = new Intl.RelativeTimeFormat(this.locale(), { numeric: 'auto' });
    // Under a minute is "now", not "in 3 seconds" when the clocks differ a little.
    return unit === 'second' ? format.format(0, 'second') : format.format(Math.round(value), unit);
  }

  /** A date and time in full, in the reader's language and time zone. */
  dateTime(iso: string): string {
    return new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  }

  /** A change as a signed percentage, e.g. "+12%"; null when there is nothing to compare with. */
  change(value: number, previous: number | undefined): string | null {
    if (previous === undefined || previous === 0) {
      return null;
    }
    const ratio = (value - previous) / Math.abs(previous);
    return new Intl.NumberFormat(this.locale(), { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(ratio);
  }
}
