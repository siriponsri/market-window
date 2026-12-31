// Deterministic snapshot diff for one watch item. Pure: no I/O, no model calls.

import { bangkokCalendar, bangkokDate } from "./kv";
import type { MonitorSnapshot, SnapshotDiff } from "./model";

function dayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function expiryWithin(expiry: string | null, today: string, cutoff: string): boolean {
  if (!expiry) return false;
  return expiry >= today && expiry <= cutoff;
}

function monthsBetween(fromIso: string, toIso: string): number {
  const [fy, fm] = fromIso.split("-").map(Number);
  const [ty, tm] = toIso.split("-").map(Number);
  if (![fy, fm, ty, tm].every(Number.isFinite)) return 0;
  return (ty - fy) * 12 + (tm - fm);
}

const ACTIVE_STATUSES = new Set(["RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION", "NOT_YET_RECRUITING"]);
const CLOSED_STATUSES = new Set(["COMPLETED", "TERMINATED", "WITHDRAWN", "SUSPENDED"]);

export function computeDiff(previous: MonitorSnapshot | null, current: MonitorSnapshot, now: Date): SnapshotDiff {
  const today = bangkokDate(now);
  const local = bangkokCalendar(now);
  const cutoffDate = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 24, local.getUTCDate()));
  const cutoff = dayString(cutoffDate);

  const diff: SnapshotDiff = {
    hasPrevious: previous !== null,
    previousFetchedAt: previous?.fetchedAt ?? null,
    newPatents: [],
    newExclusivities: [],
    expiringWithin24Months: [],
    newAndaApprovals: [],
    newTrials: [],
    closedTrials: [],
    nhsVolumeChange: null,
    newEgpAwards: [],
    thaiPrice: current.thaiPrice,
  };

  // Expiries within 24 months come from the current snapshot alone.
  const patents = current.orangeBook?.patents ?? [];
  const exclusivities = current.orangeBook?.exclusivities ?? [];
  for (const patent of patents) {
    if (!expiryWithin(patent.expirationDate, today, cutoff)) continue;
    diff.expiringWithin24Months.push({
      kind: "patent",
      label: patent.patentNumber,
      expirationDate: patent.expirationDate as string,
      monthsLeft: Math.max(0, monthsBetween(today, patent.expirationDate as string)),
    });
  }
  for (const exclusivity of exclusivities) {
    if (!expiryWithin(exclusivity.expirationDate, today, cutoff)) continue;
    diff.expiringWithin24Months.push({
      kind: "exclusivity",
      label: exclusivity.code,
      expirationDate: exclusivity.expirationDate as string,
      monthsLeft: Math.max(0, monthsBetween(today, exclusivity.expirationDate as string)),
    });
  }
  diff.expiringWithin24Months.sort(
    (a, b) => a.expirationDate.localeCompare(b.expirationDate) || a.label.localeCompare(b.label),
  );

  // NHS volume change: latest two months present in the current snapshot.
  const months = [...(current.nhs?.months ?? [])].sort((a, b) => a.period.localeCompare(b.period));
  if (months.length >= 2) {
    const previousMonth = months[months.length - 2];
    const latest = months[months.length - 1];
    if (previousMonth.total > 0) {
      diff.nhsVolumeChange = {
        latestPeriod: latest.period,
        previousPeriod: previousMonth.period,
        latestTotal: Math.round(latest.total),
        previousTotal: Math.round(previousMonth.total),
        changePct: Math.round(((latest.total - previousMonth.total) / previousMonth.total) * 10000) / 100,
      };
    }
  }

  if (!previous) return diff;

  const prevPatents = new Set((previous.orangeBook?.patents ?? []).map((patent) => patent.patentNumber));
  for (const patent of patents) {
    if (prevPatents.has(patent.patentNumber)) continue;
    diff.newPatents.push({ patentNumber: patent.patentNumber, expirationDate: patent.expirationDate });
  }
  diff.newPatents.sort((a, b) => a.patentNumber.localeCompare(b.patentNumber));

  const prevExclusivities = new Set(
    (previous.orangeBook?.exclusivities ?? []).map((item) => `${item.code}|${item.expirationDate ?? ""}`),
  );
  for (const item of exclusivities) {
    if (prevExclusivities.has(`${item.code}|${item.expirationDate ?? ""}`)) continue;
    diff.newExclusivities.push({ code: item.code, expirationDate: item.expirationDate });
  }
  diff.newExclusivities.sort((a, b) => a.code.localeCompare(b.code));

  const prevAnda = new Set(
    (previous.orangeBook?.andaHolders ?? [])
      .filter((holder) => holder.approvalDate)
      .map((holder) => `${holder.applicationNumber}|${holder.approvalDate}`),
  );
  for (const holder of current.orangeBook?.andaHolders ?? []) {
    if (!holder.approvalDate) continue;
    if (prevAnda.has(`${holder.applicationNumber}|${holder.approvalDate}`)) continue;
    diff.newAndaApprovals.push({
      application: holder.application,
      sponsorName: holder.sponsorName,
      approvalDate: holder.approvalDate,
    });
  }
  diff.newAndaApprovals.sort((a, b) => (b.approvalDate ?? "").localeCompare(a.approvalDate ?? "") || a.application.localeCompare(b.application));

  const prevStudies = new Map((previous.trials?.studies ?? []).map((study) => [study.nctId, study]));
  for (const study of current.trials?.studies ?? []) {
    const before = prevStudies.get(study.nctId);
    if (!before) {
      diff.newTrials.push({ nctId: study.nctId, title: study.title, status: study.status });
      continue;
    }
    const previousStatus = (before.status ?? "").toUpperCase();
    const status = (study.status ?? "").toUpperCase();
    if (previousStatus === status) continue;
    if (ACTIVE_STATUSES.has(previousStatus) && CLOSED_STATUSES.has(status)) {
      diff.closedTrials.push({ nctId: study.nctId, title: study.title, previousStatus: before.status, status: study.status });
    }
  }
  diff.newTrials.sort((a, b) => a.nctId.localeCompare(b.nctId));
  diff.closedTrials.sort((a, b) => a.nctId.localeCompare(b.nctId));

  const prevProjects = previous.egp?.projects ?? [];
  const prevProjectIds = new Set(prevProjects.map((project) => project.projectId).filter((id) => id.length > 0));
  const prevContractNos = new Set<string>();
  for (const project of prevProjects) for (const contractNo of project.contractNos) if (contractNo) prevContractNos.add(contractNo);
  for (const project of current.egp?.projects ?? []) {
    const isNewProject = project.projectId ? !prevProjectIds.has(project.projectId) : true;
    const newContractNos = project.contractNos.filter((contractNo) => contractNo && !prevContractNos.has(contractNo));
    if (!isNewProject && newContractNos.length === 0) continue;
    diff.newEgpAwards.push({
      projectId: project.projectId,
      projectName: project.projectName,
      buyer: project.buyer,
      transactionDate: project.transactionDate,
      agreedPriceThb: project.agreedPriceThb,
      winners: project.winners,
      contractNos: project.contractNos,
      newContractNos: isNewProject ? [...project.contractNos] : newContractNos,
    });
  }
  diff.newEgpAwards.sort((a, b) => (b.transactionDate ?? "").localeCompare(a.transactionDate ?? "") || a.projectId.localeCompare(b.projectId));

  return diff;
}
