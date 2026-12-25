import { describe, expect, it } from 'vitest';
import { changeLetterRoute, ftoSections, groupTasks, letterItems, portfolioReport, proposalScenarios, readForm, recorded } from '../../src/lib/papers/model.ts';
import { featureName, scenarioName, taskName, words } from '../../src/lib/papers/words.ts';

describe('working document models', () => {
  it('keeps flagged rows outside reviewed support', () => {
    const result = ftoSections([{ id: 'a', reviewStatus: 'flagged' }, { id: 'b', reviewStatus: 'locked' }, { id: 'c', reviewStatus: 'unreviewed' }]);
    expect(result.notUsable.map((row) => row.id)).toEqual(['a']);
    expect(result.reviewed.map((row) => row.id)).toEqual(['b']);
    expect(result.pending.map((row) => row.id)).toEqual(['c']);
  });
  it('keeps every unusable status out of reviewed support', () => {
    const statuses = ['flagged', 'rejected', 'parent-missing', 'claim-missing', 'unresolved'];
    const result = ftoSections(statuses.map((reviewStatus) => ({ id: reviewStatus, reviewStatus })));
    expect(result.reviewed).toHaveLength(0);
    expect(result.notUsable).toHaveLength(statuses.length);
  });
  it('handles broken saved data and wrong field types', () => {
    const defaults = { route: 'dip', enclosures: [], alternatives: [], decision: '' };
    expect(readForm('{broken', defaults)).toEqual(defaults);
    expect(readForm('{"route":"invalid","enclosures":42,"decision":false}', defaults)).toEqual(defaults);
  });
  it('provides both languages for each table word', () => {
    for (const pair of Object.values(words)) expect(pair.every((value) => value.length > 0)).toBe(true);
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
  it('offers each recipient only its own records', () => {
    const digest = { edition: 'v1', sha256: 'digest', locator: 'claim 1' };
    const fto = {
      rows: [
        { id: 'us', feature: 'US 9034300', territory: 'US', originalClaimNumber: '1', reviewStatus: 'locked', sourceIds: ['US9034300'] },
        { id: 'thai', feature: 'Thai patent status', territory: 'TH', reviewStatus: 'unresolved', sourceIds: [] },
      ],
      sources: [{ ...digest, edition: '8dcd3fd4ea75', sourceId: 'US9034300' }, { ...digest, sourceId: 'hsa' }],
    };
    const regulatory = {
      rows: [{ id: 'drugs-at-fda:NDA212279', authority: 'FDA', kind: 'approval', form: 'FOAM', approvalDate: '2019-11-07',
        sourceRefs: [{ ...digest, sourceId: 'drugs-at-fda' }] }],
    };
    const thai = { id: 'row:thai', label: 'Thai patent status, Unresolved, for counsel', source: '' };
    expect(letterItems(fto, regulatory, 'dip', 'en', 'Not recorded')).toEqual([thai]);
    expect(letterItems(fto, regulatory, 'counsel', 'en', 'Not recorded')).toEqual([
      { id: 'row:us', label: 'US 9034300, Claim 1, Locked', source: 'Google Patents, US9034300' }, thai,
    ]);
    expect(letterItems(fto, regulatory, 'fda', 'en', 'Not recorded')).toEqual([
      { id: 'row:drugs-at-fda:NDA212279', label: 'FDA, NDA212279, New drug application, FOAM, 7 Nov 2019', source: 'Drugs@FDA (v1)' },
    ]);
    expect(letterItems(fto, null, 'fda', 'en', 'Not recorded')).toEqual([]);
  });
  it('joins the same open task on several rows', () => {
    const rows = [{ id: 'a', feature: 'US 1' }, { id: 'b', feature: 'US 2' }];
    const review = { label: 'Review', labelKey: 'fto.unreviewed', owner: 'Patent analyst' };
    expect(groupTasks([{ ...review, rowId: 'a' }, { ...review, rowId: 'b' }, { label: 'Lookup', owner: 'Counsel' }], rows)).toEqual([
      { ...review, features: ['US 1', 'US 2'] },
      { label: 'Lookup', labelKey: undefined, owner: 'Counsel', features: [] },
    ]);
  });
  it('uses saved names and translates Studio kinds and FTO keys', () => {
    expect(scenarioName({ name: 'Saved plan', kind: 'base' }, 'th', 'ไม่ได้บันทึก')).toBe('Saved plan');
    expect(scenarioName({ kind: 'delayed' }, 'th', 'ไม่ได้บันทึก')).toBe('เปิดตัวล่าช้า');
    expect(featureName('Thai patent status', 'th', 'ไม่ได้บันทึก')).toBe('สถานะสิทธิบัตรในไทย');
    expect(taskName('Old engine wording', 'fto.flagged', 'th', 'ไม่ได้บันทึก')).toBe('ตรวจสอบและปิดประเด็นที่แจ้ง');
    expect(taskName('Unknown engine wording', undefined, 'th', 'ไม่ได้บันทึก')).toBe('ไม่ได้บันทึก');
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
