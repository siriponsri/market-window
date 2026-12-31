import type { ModuleView, ProjectedRow, SourceRef } from '../g3/index.ts';
import { sourceLabel } from '../sourceNames.ts';
import { formatDay } from '../dates.ts';
import { featureName, ftoWord, regulatoryKind, word } from './words.ts';

const unusable = new Set(['flagged', 'rejected', 'parent-missing', 'claim-missing', 'unresolved']);
export const recorded = (value: unknown, missing: string): string =>
  value === null || value === undefined || value === '' ? missing : String(value);

/** Ignore damaged or obsolete saved fields rather than passing them to controls. */
export function readForm<T extends { route: string; enclosures: string[]; alternatives: string[] }>(raw: string | null, defaults: T): T {
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...defaults };
    const result: Record<string, unknown> = { ...defaults };
    for (const [key, value] of Object.entries(parsed)) {
      if (!Object.hasOwn(defaults, key)) continue;
      if (['enclosures', 'alternatives'].includes(key)) {
        if (Array.isArray(value) && value.every((item) => typeof item === 'string')) result[key] = value;
      } else if (typeof value === 'string') result[key] = value;
    }
    if (!['dip', 'fda', 'counsel'].includes(String(result.route))) result.route = 'dip';
    return result as T;
  } catch {
    return { ...defaults };
  }
}

/** A disputed or incomplete row must never be presented as reviewed support. */
export function ftoSections(rows: ProjectedRow[]) {
  const reviewed: ProjectedRow[] = [], notUsable: ProjectedRow[] = [], pending: ProjectedRow[] = [];
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const status = typeof row.reviewStatus === 'string' ? row.reviewStatus : 'unknown';
    counts[status] = (counts[status] ?? 0) + 1;
    if (unusable.has(status) || (row.kind === 'scopeCheck' && typeof row.evidenceRoute === 'string' && row.evidenceRoute !== row.route)) notUsable.push(row);
    else if (status === 'verified' || status === 'locked') reviewed.push(row);
    else pending.push(row);
  }
  return { reviewed, notUsable, pending, counts };
}

export const portfolioStates = ['matched', 'duplicate', 'ambiguous', 'unmatched', 'rejected', 'invalid'] as const;
export type PortfolioState = typeof portfolioStates[number];
export function portfolioReport(rows: ProjectedRow[], importId: string, scout: ProjectedRow[]) {
  const counts = Object.fromEntries(portfolioStates.map((state) => [state, 0])) as Record<PortfolioState, number>;
  const selected = rows.filter((row) => row.importId === importId).map((row) => {
    const raw = row.resolution === 'rejected' ? 'rejected' : row.status;
    const normalized = raw === 'known' ? 'matched' : raw === 'parse_error' ? 'invalid' : raw;
    if (!portfolioStates.includes(normalized as PortfolioState)) throw new Error('Unknown portfolio state');
    const state = normalized as PortfolioState;
    counts[state]++;
    const match = state === 'matched' ? scout.find((candidate) => candidate.id === row.drugId || candidate.drugId === row.drugId) : undefined;
    return { row, state, position: match?.inReleasedQueue === true ? match.rank ?? null : null };
  });
  return { rows: selected, counts, total: selected.length };
}

export function proposalScenarios(view: Pick<ModuleView, 'rows'>, mainId: string, alternatives: string[]) {
  const main = view.rows.find((row) => row.id === mainId) ?? null;
  return { main, alternatives: view.rows.filter((row) => row.id !== mainId && alternatives.includes(row.id)),
    requestedFunding: main?.investment ?? null };
}

export type LetterRoute = 'dip' | 'fda' | 'counsel';
export function changeLetterRoute<T extends { route: LetterRoute; enclosures: string[] }>(form: T, route: LetterRoute): T {
  return route === form.route ? form : { ...form, route, enclosures: [] };
}

export const letterRoutes = ['dip', 'fda', 'counsel'] as const;
export interface PaperForm {
  route: LetterRoute;
  enclosures: string[];
  alternatives: string[];
  date: string;
  request: string;
  decision: string;
  role: string;
  company: string;
  sender: string;
  position: string;
  addressee: string;
  subject: string;
  main: string;
  funding: string;
  owner: string;
  assumptions: string;
  milestones: string;
  stop: string;
  approval: string;
  batch: string;
}

export interface LetterItem {
  id: string;
  label: string;
  source: string;
}

/** Names the source and its edition. An edition that is only a digest says nothing to a reader. */
function sourceLine(refs: SourceRef[]): string {
  const digest = /^[0-9a-f]{12,}$/;
  return [...new Set(refs.map((ref) => sourceLabel(ref) + (digest.test(ref.edition) ? '' : ` (${ref.edition})`)))].join('; ');
}

function ftoItem(row: ProjectedRow, sources: SourceRef[], lang: 'en' | 'th', missing: string): LetterItem {
  const ids = Array.isArray(row.sourceIds) ? row.sourceIds : [];
  const claim = row.originalClaimNumber ? `${word('claim', lang, missing)} ${row.originalClaimNumber}` : '';
  return {
    id: 'row:' + row.id,
    label: [featureName(row.feature, lang, missing), claim, ftoWord(row.reviewStatus, lang, missing)].filter(Boolean).join(', '),
    source: sourceLine(sources.filter((source) => ids.includes(source.sourceId))),
  };
}

function regulatoryItem(row: ProjectedRow, lang: 'en' | 'th', missing: string): LetterItem {
  const record = row.id.slice(row.id.indexOf(':') + 1);
  const date = row.registrationDate ?? row.approvalDate ?? row.recommendationDate;
  return {
    id: 'row:' + row.id,
    label: [row.authority, record, regulatoryKind(row.kind, lang, missing), row.form, typeof date === 'string' && date ? formatDay(date, lang) : '']
      .filter(Boolean).join(', '),
    source: sourceLine(((row.sourceRefs ?? []) as SourceRef[]).slice(0, 1)),
  };
}

/** Each recipient sees only its own records: Thai patent rows, regulatory records, or the whole FTO review. */
export function letterItems(fto: Pick<ModuleView, 'rows' | 'sources'>, regulatory: Pick<ModuleView, 'rows'> | null,
  route: LetterRoute, lang: 'en' | 'th', missing: string): LetterItem[] {
  if (route === 'fda') return regulatory?.rows.map((row) => regulatoryItem(row, lang, missing)) ?? [];
  return fto.rows.filter((row) => route === 'counsel' || row.territory === 'TH')
    .map((row) => ftoItem(row, fto.sources, lang, missing));
}

export interface TaskGroup { label: string; labelKey?: string; owner?: string; features: string[] }

/** The same open task on several rows is one line that names those rows. */
export function groupTasks(tasks: { label: string; owner?: string; labelKey?: string; rowId?: string }[], rows: ProjectedRow[]): TaskGroup[] {
  const features = new Map(rows.map((row) => [row.id, row.feature]));
  const groups = new Map<string, TaskGroup>();
  for (const { label, labelKey, owner, rowId } of tasks) {
    const key = JSON.stringify([labelKey ?? label, owner]);
    const group = groups.get(key) ?? { label, labelKey, owner, features: [] };
    groups.set(key, group);
    const feature = rowId === undefined ? undefined : features.get(rowId);
    if (typeof feature === 'string' && !group.features.includes(feature)) group.features.push(feature);
  }
  return [...groups.values()];
}
