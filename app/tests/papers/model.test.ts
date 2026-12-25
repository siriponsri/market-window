import { describe, expect, it } from 'vitest';
import { changeLetterRoute, ftoSections, portfolioReport, proposalScenarios, recorded } from '../../src/lib/papers/model.ts';

describe('working document models', () => {
  it('keeps flagged rows outside reviewed support', () => {
    const result = ftoSections([{ id: 'a', reviewStatus: 'flagged' }, { id: 'b', reviewStatus: 'locked' }, { id: 'c', reviewStatus: 'unreviewed' }]);
    expect(result.notUsable.map((row) => row.id)).toEqual(['a']);
    expect(result.reviewed.map((row) => row.id)).toEqual(['b']);
    expect(result.pending.map((row) => row.id)).toEqual(['c']);
  });
  it('counts one batch once and preserves rejected resolution', () => {
    const rows = ['known', 'duplicate', 'ambiguous', 'unmatched', 'parse_error'].map((status, i) => ({ id: String(i), importId: 'one', status, drugId: 'd' }));
    rows.push({ id: 'r', importId: 'one', status: 'unmatched', drugId: 'd', resolution: 'rejected' } as typeof rows[number]);
    rows.push({ id: 'other', importId: 'two', status: 'known', drugId: 'd' });
    const result = portfolioReport(rows, 'one', [{ id: 'd', rank: 4, inReleasedQueue: true }]);
    expect(Object.values(result.counts).reduce((a, b) => a + b, 0)).toBe(6);
    expect(Object.values(result.counts)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(result.rows[0].position).toBe(4);
  });
  it('clears enclosures on route change', () => {
    expect(changeLetterRoute({ route: 'dip', enclosures: ['a'] }, 'fda')).toEqual({ route: 'fda', enclosures: [] });
  });
  it('uses scenario values as saved and retains missing values', () => {
    const view = { rows: [{ id: 'a', investment: '123.45', result: { revenue: '765.43' } }] };
    const result = proposalScenarios(view, 'a', []);
    expect(result.requestedFunding).toBe('123.45');
    expect(result.main?.result).toEqual({ revenue: '765.43' });
    expect(recorded(null, 'Not recorded')).toBe('Not recorded');
    expect(recorded(0, 'Not recorded')).toBe('0');
  });
});
