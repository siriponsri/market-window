import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import { fetchTrials, TRIALS_SOURCE } from "../../src/lib/live/trials";
import metforminStudies from "./fixtures/trials-metformin.json";
import apixabanStudies from "./fixtures/trials-apixaban.json";
import { makeFetch } from "./test-utils";

describe("ClinicalTrials.gov adapter", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("normalises metformin studies with status, phase, sponsor, dates and NCT link", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("query.intr=metformin"), body: metforminStudies },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchTrials("metformin");
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(TRIALS_SOURCE);
    expect(envelope.url).toContain("query.intr=metformin");
    expect(envelope.url).toContain("countTotal=true");
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("filter.overallStatus=RECRUITING");
    const data = envelope.data;
    expect(data?.query).toBe("metformin");
    expect(data?.studies).toHaveLength(5);
    expect(data?.total).toBe(5);
    expect(data?.studies[0]).toEqual({
      nctId: "NCT02186847",
      title: "Chemotherapy and Radiation Therapy With or Without Metformin Hydrochloride in Treating Patients With Stage III Non-small Cell Lung Cancer",
      status: "COMPLETED",
      phases: ["PHASE2"],
      sponsor: "NRG Oncology",
      startDate: "2014-08",
      completionDate: "2025-09-04",
      lastUpdatePostDate: "2026-07-13",
      url: "https://clinicaltrials.gov/study/NCT02186847",
    });
    expect(typeof data?.nextPageToken === "string" || data?.nextPageToken === null).toBe(true);
  });

  it("normalises apixaban studies", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("query.intr=apixaban"), body: apixabanStudies },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchTrials("apixaban");
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.studies.length).toBeGreaterThan(0);
    expect(envelope.data?.studies[0]?.nctId).toMatch(/^NCT\d{8}$/);
    expect(envelope.data?.studies[0]?.url).toBe(`https://clinicaltrials.gov/study/${envelope.data?.studies[0]?.nctId}`);
  });

  it("uses totalCount when the API returns it", async () => {
    const body = {
      totalCount: 4321,
      nextPageToken: "tok",
      studies: [
        {
          protocolSection: {
            identificationModule: { nctId: "NCT00000001", briefTitle: "Example" },
            statusModule: { overallStatus: "RECRUITING" },
            designModule: { phases: ["PHASE3"] },
            sponsorCollaboratorsModule: { leadSponsor: { name: "Sponsor" } },
          },
        },
      ],
    };
    const { fetchImpl } = makeFetch([{ match: (url) => url.includes("query.intr=example"), body }]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchTrials("example");
    expect(envelope.data?.total).toBe(4321);
    expect(envelope.data?.nextPageToken).toBe("tok");
    expect(envelope.data?.studies[0]).toMatchObject({ nctId: "NCT00000001", status: "RECRUITING", startDate: null });
  });

  it("asks the registry for the full recruiting count when the first page is a sample", async () => {
    const page = { totalCount: 3166, nextPageToken: "tok", studies: metforminStudies.studies };
    const reply = (count: { status?: number; body: unknown }) =>
      makeFetch([
        { match: (url) => url.includes("filter.overallStatus=RECRUITING"), ...count },
        { match: (url) => url.includes("query.intr=metformin"), body: page },
      ]).fetchImpl;
    configureFetcher({ fetchImpl: reply({ body: { totalCount: 169, studies: [] } }) });
    expect((await fetchTrials("metformin")).data?.recruitingTotal).toBe(169);
    resetFetcher();
    configureFetcher({ sleep: async () => {}, fetchImpl: reply({ status: 500, body: {} }) });
    const failed = await fetchTrials("metformin");
    expect(failed.data?.studies.length).toBeGreaterThan(0);
    expect(failed.data?.recruitingTotal).toBeNull();
  });

  it("clamps pageSize and encodes the intervention name", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("query.intr="), body: { studies: [] } },
    ]);
    configureFetcher({ fetchImpl });
    await fetchTrials("metformin hcl", { pageSize: 5000 });
    expect(calls[0]).toContain("pageSize=1000");
    expect(calls[0]).toContain("query.intr=metformin%20hcl");
    await fetchTrials("metformin", { pageSize: 0 });
    expect(calls[1]).toContain("pageSize=1");
  });

  it("returns an error envelope on HTTP failure", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("query.intr="), status: 500, body: { error: "boom" } },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchTrials("metformin");
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(500);
    expect(envelope.error).toContain("HTTP 500");
  });

  it("rejects an empty query without fetching", async () => {
    const { calls, fetchImpl } = makeFetch([]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchTrials("  ");
    expect(calls).toHaveLength(0);
    expect(envelope.error).toBe("Enter a drug name");
  });
});
