// Server-side official data snapshot for one ingredient (deterministic, no LLM).
// Reuses the pure browser live data adapters where they are runtime-neutral
// (openFDA Orange Book, RxNav, ClinicalTrials.gov, NHS SCMD fetcher, e-GP
// normaliser) and the pure Thai median price matcher.

import priceJson from "../../../app/public/thai/median-prices-20261116.json";
import { summariseOrangeBook, summariseTrials } from "../../../app/src/lib/liveDossier";
import { SCMD_PACKAGES, fetchScmd, packageShowUrl } from "../../../app/src/lib/live/nhs";
import { fetchOrangeBook, orangeBookUrl } from "../../../app/src/lib/live/openfda";
import { findThaiPriceCandidates, type ThaiPriceData } from "../../../app/src/lib/live/thaiPrice";
import { fetchTrials, trialsUrl } from "../../../app/src/lib/live/trials";
import {
  EGP_PUBLIC_URL,
  handleEgpContractsRequest,
} from "../egp";
import type { WorkerEnv } from "../types";
import type {
  MonitorSnapshot,
  OfficialSource,
  SnapshotEgp,
  SnapshotNhs,
  SnapshotOrangeBook,
  SnapshotThaiPrice,
  SnapshotTrials,
} from "./model";

export const THAI_PRICE_SOURCE_URL =
  "https://market-window.srihangpiboon-siri.workers.dev/thai/median-prices-20261116.json";
export const THAI_PRICE_LABEL = "Thai MOPH median drug prices (16 Nov 2026)";
export const EGP_SNAPSHOT_LIMIT = 100;

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function buildOrangeBook(data: Awaited<ReturnType<typeof fetchOrangeBook>>["data"]): SnapshotOrangeBook | null {
  if (!data) return null;
  const summary = summariseOrangeBook(data);
  return {
    total: summary.total,
    rld: summary.rld
      ? {
          brandName: summary.rld.brandName,
          application: summary.rld.application,
          sponsorName: summary.rld.sponsorName,
          strengths: summary.rld.strengths,
        }
      : null,
    patents: summary.patents.map((patent) => ({
      patentNumber: patent.patentNumber,
      expirationDate: patent.expirationDate,
      drugSubstance: patent.drugSubstance,
      drugProduct: patent.drugProduct,
      useCodes: patent.useCodes,
    })),
    exclusivities: summary.exclusivities.map((item) => ({ code: item.code, expirationDate: item.expirationDate })),
    andaHolders: summary.andaHolders.map((holder) => ({
      application: holder.application,
      applicationNumber: holder.applicationNumber,
      sponsorName: holder.sponsorName,
      approvalDate: holder.approvalDate,
      strengths: holder.strengths,
    })),
    approvedAndaHolderCount: summary.approvedAndaHolderCount,
  };
}

function buildTrials(data: Awaited<ReturnType<typeof fetchTrials>>["data"]): SnapshotTrials | null {
  if (!data) return null;
  const summary = summariseTrials(data);
  return {
    total: summary.total,
    recruitingCount: summary.recruitingCount,
    studies: summary.trials.map((trial) => ({
      nctId: trial.nctId,
      title: trial.title,
      status: trial.status,
      sponsor: trial.sponsor,
      startDate: trial.startDate,
      completionDate: trial.completionDate,
    })),
  };
}

function changePercent(latest: number, previous: number | undefined): number | null {
  if (previous === undefined || !Number.isFinite(previous) || previous <= 0) return null;
  return Math.round(((latest - previous) / previous) * 10000) / 100;
}

function buildNhs(data: Awaited<ReturnType<typeof fetchScmd>>["data"]): SnapshotNhs | null {
  if (!data) return null;
  const periods = [...data.months].sort((a, b) => a.localeCompare(b));
  const totals = new Map<string, number>();
  for (const period of periods) totals.set(period, 0);
  for (const vmp of data.vmps) {
    for (const point of vmp.series) {
      if (!totals.has(point.period)) continue;
      totals.set(point.period, (totals.get(point.period) ?? 0) + point.value);
    }
  }
  const months = periods.map((period) => ({ period, total: totals.get(period) ?? 0 }));
  const latestPeriod = months.length > 0 ? months[months.length - 1].period : data.latestPeriod;
  const previousPeriod = months.length > 1 ? months[months.length - 2].period : null;

  const topVmps = data.vmps
    .map((vmp) => {
      const byPeriod = new Map(vmp.series.map((point) => [point.period, point.value]));
      const period = latestPeriod ?? "";
      const latestQuantity = byPeriod.get(period) ?? 0;
      const previousQuantity = previousPeriod ? byPeriod.get(previousPeriod) : undefined;
      return {
        snomedCode: vmp.snomedCode,
        name: vmp.name,
        unitName: vmp.unitName,
        latestPeriod: period,
        latestQuantity,
        changePct: changePercent(latestQuantity, previousQuantity),
      };
    })
    .filter((vmp) => vmp.latestQuantity > 0 || vmp.changePct !== null)
    .sort((a, b) => b.latestQuantity - a.latestQuantity || a.name.localeCompare(b.name))
    .slice(0, 5);

  return {
    latestPeriod: data.latestPeriod ?? (latestPeriod || null),
    isProvisional: data.isProvisional,
    months,
    topVmps,
  };
}

function buildEgp(data: Awaited<ReturnType<typeof handleEgpContractsRequest>>["data"]): SnapshotEgp | null {
  if (!data) return null;
  const projects = [...data.projects]
    .sort((a, b) => (b.transactionDate ?? "").localeCompare(a.transactionDate ?? "") || a.projectId.localeCompare(b.projectId))
    .slice(0, EGP_SNAPSHOT_LIMIT)
    .map((project) => ({
      projectId: project.projectId,
      projectName: project.projectName,
      buyer: project.buyer || project.buyerSub,
      transactionDate: project.transactionDate,
      agreedPriceThb: project.agreedPriceThb,
      status: project.status,
      winners: project.winners.map((winner) => winner.name).filter((name) => name.length > 0),
      contractNos: project.winners.map((winner) => winner.contractNo).filter((no) => no.length > 0),
    }));
  return { total: data.total, returned: projects.length, projects };
}

export function matchThaiPrice(query: string): SnapshotThaiPrice[] {
  const data = priceJson as unknown as ThaiPriceData;
  return findThaiPriceCandidates(query, data.rows)
    .slice(0, 3)
    .map((candidate) => ({
      id: candidate.row.id,
      nameEn: candidate.row.nameEn,
      strength: candidate.row.strength,
      dosageForm: candidate.row.dosageForm,
      unit: candidate.row.unit,
      priceThb: candidate.row.priceThb,
      match: candidate.match,
      rank: candidate.rank,
    }));
}

export async function fetchSnapshot(query: string, env: WorkerEnv, now: Date = new Date()): Promise<MonitorSnapshot> {
  const errors: string[] = [];
  const officialSources: OfficialSource[] = [];
  const cleanQuery = query.trim();

  const [orangeResult, trialsResult, nhsResult, egpResult] = await Promise.all([
    fetchOrangeBook(cleanQuery, { limit: 1000 }).catch((error) => {
      errors.push(`Orange Book request failed: ${message(error)}`);
      return null;
    }),
    fetchTrials(cleanQuery, { pageSize: 100 }).catch((error) => {
      errors.push(`ClinicalTrials.gov request failed: ${message(error)}`);
      return null;
    }),
    fetchScmd(cleanQuery, { monthsBack: 2, concurrency: 2 }).catch((error) => {
      errors.push(`NHS SCMD request failed: ${message(error)}`);
      return null;
    }),
    handleEgpContractsRequest(
      `https://monitor.internal/api/egp/contracts?q=${encodeURIComponent(cleanQuery)}`,
      env,
    ).catch((error) => {
      errors.push(`e-GP request failed: ${message(error)}`);
      return null;
    }),
  ]);

  let orangeBook: SnapshotOrangeBook | null = null;
  if (orangeResult && !orangeResult.error && orangeResult.data) {
    orangeBook = buildOrangeBook(orangeResult.data);
  } else if (orangeResult) {
    errors.push(`Orange Book: ${orangeResult.error ?? "no data"}`);
  }

  let trials: SnapshotTrials | null = null;
  if (trialsResult && !trialsResult.error && trialsResult.data) {
    trials = buildTrials(trialsResult.data);
  } else if (trialsResult) {
    errors.push(`ClinicalTrials.gov: ${trialsResult.error ?? "no data"}`);
  }

  let nhs: SnapshotNhs | null = null;
  if (nhsResult && nhsResult.data) {
    nhs = buildNhs(nhsResult.data);
    if (nhsResult.error) errors.push(`NHS SCMD partial: ${nhsResult.error}`);
  } else if (nhsResult) {
    errors.push(`NHS SCMD: ${nhsResult.error ?? "no data"}`);
  }

  let egp: SnapshotEgp | null = null;
  if (egpResult && !egpResult.error && egpResult.data) {
    egp = buildEgp(egpResult.data);
  } else if (egpResult) {
    errors.push(`e-GP: ${egpResult.error ?? "no data"}`);
  }

  if (orangeBook) officialSources.push({ url: orangeBookUrl(cleanQuery), label: "openFDA Orange Book" });
  if (trials) officialSources.push({ url: trialsUrl(cleanQuery), label: "ClinicalTrials.gov (API v2)" });
  if (nhs) officialSources.push({ url: packageShowUrl(SCMD_PACKAGES[0].id), label: "NHS England SCMD (NHSBSA)" });
  if (egp) officialSources.push({ url: EGP_PUBLIC_URL, label: "Thai e-GP, DGA Open Government Data API" });
  officialSources.push({ url: THAI_PRICE_SOURCE_URL, label: THAI_PRICE_LABEL });

  return {
    fetchedAt: now.toISOString(),
    query: cleanQuery,
    orangeBook,
    trials,
    nhs,
    egp,
    thaiPrice: matchThaiPrice(cleanQuery),
    officialSources,
    errors,
  };
}
