import type { ModuleView, ProjectedRow } from '../g3/index.ts';

const unusable = new Set(['flagged', 'rejected', 'parent-missing', 'claim-missing', 'unresolved']);
export const recorded = (value: unknown, missing: string): string =>
  value === null || value === undefined || value === '' ? missing : String(value);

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
