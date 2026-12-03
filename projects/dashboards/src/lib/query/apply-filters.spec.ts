import { describe, expect, it } from 'vitest';
import { DashboardFilters, QueryDocument } from '../contract/model';
import { applyFilters, autoInterval, isEmpty } from './apply-filters';

const filters: DashboardFilters = {
  period: { last: 7, unit: 'day' },
  compare: 'none',
  where: [{ field: 'country', op: 'eq', value: 'EG' }],
};

describe('applyFilters', () => {
  it('adds the dashboard conditions to the widget own and keeps both', () => {
    const query: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [{ field: 'plan', op: 'eq', value: 'pro' }] };
    const run = applyFilters(query, filters);
    expect(run.where.map((c) => c.field)).toEqual(['country', 'plan']);
    expect(run.period).toEqual({ last: 7, unit: 'day' });
    expect(query.where).toHaveLength(1);
  });

  it('resolves an automatic sparkline interval from the period', () => {
    const query: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [], sparkline: 'auto' };
    expect(applyFilters(query, filters, new Date('2026-11-25T12:00:00Z')).sparkline).toBe('day');
    expect(applyFilters({ ...query, sparkline: 'week' }, filters).sparkline).toBe('week');
  });

  it('counts a week cycle in the reader zone, never one the widget keeps', () => {
    const query: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [], cycle: 'week' };
    const run = applyFilters(query, filters);
    expect(run.zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(query.zone).toBeUndefined();
    expect(applyFilters({ measure: query.measure, where: [] }, filters).zone).toBeUndefined();
  });

  it('keeps a widget own period over the dashboard one', () => {
    const query: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [], period: { last: 30, unit: 'day' } };
    expect(applyFilters(query, filters).period).toEqual({ last: 30, unit: 'day' });
  });
});

describe('autoInterval', () => {
  const now = new Date('2026-11-25T12:00:00Z');

  it('follows the period: hours, days, weeks, months', () => {
    expect(autoInterval({ last: 24, unit: 'hour' }, now)).toBe('hour');
    expect(autoInterval({ last: 7, unit: 'day' }, now)).toBe('day');
    expect(autoInterval({ last: 90, unit: 'day' }, now)).toBe('day');
    expect(autoInterval({ last: 12, unit: 'month' }, now)).toBe('week');
    expect(autoInterval({ from: '2024-01-01T00:00:00Z', to: '2026-01-01T00:00:00Z' }, now)).toBe('month');
  });

  it('is resolved before the data source sees the query, from the period that applies', () => {
    const query: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [], interval: 'auto' };
    expect(applyFilters(query, filters, now).interval).toBe('day');
    expect(applyFilters({ ...query, period: { last: 24, unit: 'hour' } }, filters, now).interval).toBe('hour');
    expect(applyFilters({ ...query, interval: 'week' }, filters, now).interval).toBe('week');
  });

  it('keeps a split over time to one line per chart colour, and leaves a split by a field alone', () => {
    const split: QueryDocument = { measure: { aggregate: 'count', of: 'signup' }, where: [], interval: 'day', by: 'country' };
    expect(applyFilters(split, filters, now).limit).toBe(4);
    expect(applyFilters({ ...split, limit: 2 }, filters, now).limit).toBe(2);
    expect(applyFilters({ ...split, limit: 30 }, filters, now).limit).toBe(4);
    expect(applyFilters({ ...split, interval: undefined, limit: 30 }, filters, now).limit).toBe(30);
  });
});

describe('isEmpty', () => {
  it('treats zero as a number, and no buckets or rows as nothing', () => {
    expect(isEmpty({ kind: 'number', value: 0 })).toBe(false);
    expect(isEmpty({ kind: 'series', buckets: [], series: [] })).toBe(true);
    expect(isEmpty({ kind: 'table', columns: ['a'], rows: [] })).toBe(true);
    expect(isEmpty({ kind: 'noAccess' })).toBe(false);
  });
});
