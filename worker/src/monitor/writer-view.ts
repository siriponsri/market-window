// Bounded view of a snapshot for the writer prompt. The raw snapshot can exceed
// 60 KB; cutting its JSON hid the NHS and Thai price data from the writer.

import type { MonitorSnapshot } from "./model";

const MAX_DATED_ROWS = 12;
const MAX_ROWS = 8;

const newestFirst = (a: string | null, b: string | null): number => (b ?? "").localeCompare(a ?? "");

/** Rows that have not expired yet, once each, soonest first. */
function upcoming<T extends { expirationDate: string | null }>(rows: T[], today: string, id: (row: T) => string): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) {
    if (row.expirationDate && row.expirationDate >= today) byKey.set(`${id(row)}|${row.expirationDate}`, row);
  }
  return [...byKey.values()].sort((a, b) => (a.expirationDate ?? "").localeCompare(b.expirationDate ?? ""));
}

export function writerView(snapshot: MonitorSnapshot): Record<string, unknown> {
  const today = snapshot.fetchedAt.slice(0, 10);
  const { orangeBook, trials, nhs, egp } = snapshot;
  const patents = upcoming(orangeBook?.patents ?? [], today, (row) => row.patentNumber);
  const exclusivities = upcoming(orangeBook?.exclusivities ?? [], today, (row) => row.code);
  return {
    today,
    orangeBook: orangeBook && {
      rld: orangeBook.rld,
      approvedAndaHolderCount: orangeBook.approvedAndaHolderCount,
      unexpiredPatentCount: new Set(patents.map((row) => row.patentNumber)).size,
      nextPatentExpiries: patents.slice(0, MAX_DATED_ROWS)
        .map(({ patentNumber, expirationDate, drugSubstance, drugProduct }) => ({ patentNumber, expirationDate, drugSubstance, drugProduct })),
      lastPatentExpiry: patents.at(-1)?.expirationDate ?? null,
      nextExclusivityExpiries: exclusivities.slice(0, MAX_DATED_ROWS),
      latestAndaApprovals: [...orangeBook.andaHolders]
        .sort((a, b) => newestFirst(a.approvalDate, b.approvalDate))
        .slice(0, MAX_ROWS)
        .map(({ application, sponsorName, approvalDate }) => ({ application, sponsorName, approvalDate })),
    },
    clinicalTrials: trials && {
      total: trials.total,
      recruitingCount: trials.recruitingCount,
      latestStarts: [...trials.studies]
        .sort((a, b) => newestFirst(a.startDate, b.startDate))
        .slice(0, MAX_ROWS)
        .map((study) => ({ ...study, title: study.title.slice(0, 200) })),
    },
    nhsEnglandHospitalUse: nhs && {
      latestPeriod: nhs.latestPeriod,
      isProvisional: nhs.isProvisional,
      monthlyQuantity: nhs.months.map(({ period, total }) => ({ period, total: Math.round(total) })),
      topProducts: nhs.topVmps.slice(0, MAX_ROWS)
        .map(({ name, unitName, latestPeriod, latestQuantity, changePct }) => ({ name, unitName, latestPeriod, latestQuantity: Math.round(latestQuantity), changePct })),
    },
    thaiGovernmentPurchases: egp && {
      total: egp.total,
      latestProjects: [...egp.projects]
        .sort((a, b) => newestFirst(a.transactionDate, b.transactionDate))
        .slice(0, MAX_ROWS)
        .map(({ projectName, buyer, transactionDate, agreedPriceThb, status, winners }) => ({
          projectName: projectName.slice(0, 200), buyer, transactionDate, agreedPriceThb, status, winners: winners.slice(0, 3),
        })),
    },
    thaiMedianPrices: snapshot.thaiPrice.slice(0, MAX_ROWS)
      .map(({ nameEn, strength, dosageForm, unit, priceThb }) => ({ nameEn, strength, dosageForm, unit, priceThb })),
    unavailableSources: snapshot.errors,
  };
}
