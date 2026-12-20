import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { configureFetcher, resetFetcher } from "../../src/lib/live/fetcher";
import {
  DRUGSFDA_SOURCE,
  fetchDrugsFda,
  fetchNdc,
  fetchOrangeBook,
  formatFdaDate,
  NDC_SOURCE,
  ORANGEBOOK_SOURCE,
} from "../../src/lib/live/openfda";
import drugsfdaMetformin from "./fixtures/openfda-drugsfda-metformin.json";
import ndcMetformin from "./fixtures/openfda-ndc-metformin.json";
import orangeBookApixaban from "./fixtures/openfda-orangebook-apixaban.json";
import orangeBookEliquis from "./fixtures/openfda-orangebook-eliquis.json";
import orangeBookNone from "./fixtures/openfda-orangebook-none.json";
import { makeFetch } from "./test-utils";

describe("openFDA adapters", () => {
  beforeEach(() => {
    resetFetcher();
    configureFetcher({ now: () => new Date("2026-12-20T10:00:00.000Z"), sleep: async () => {} });
  });

  afterEach(() => {
    resetFetcher();
  });

  it("normalises Drugs@FDA applications, submissions and products", async () => {
    const { calls, fetchImpl } = makeFetch([
      { match: (url) => url.includes("/drugsfda.json"), body: drugsfdaMetformin },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchDrugsFda("metformin");
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(DRUGSFDA_SOURCE);
    expect(envelope.url).toContain("products.active_ingredients.name");
    expect(calls).toHaveLength(1);
    const data = envelope.data;
    expect(data?.query).toBe("metformin");
    expect(data?.total).toBe(220);
    expect(envelope.truncated).toBe(true);
    expect(envelope.total).toBe(220);
    expect(data?.lastUpdated).toBe("2026-12-18");
    expect(data?.results).toHaveLength(3);
    const first = data?.results[0];
    expect(first?.applicationNumber).toBe("ANDA204591");
    expect(first?.sponsorName).toBe("TEVA PHARMS USA INC");
    expect(first?.submissions[0]).toMatchObject({ type: "ORIG", number: "1", status: "TA", statusDate: "2015-09-29" });
    expect(first?.approvalDate).toBeNull();
    expect(first?.products[0]?.brandName).toBe("SITAGLIPTIN PHOSPHATE; METFORMIN HYDROCHLORIDE");
    expect(first?.products[0]?.activeIngredients[1]).toEqual({ name: "METFORMIN HYDROCHLORIDE", strength: "1000MG" });
    expect(first?.products[0]?.dosageForm).toBe("TABLET, EXTENDED RELEASE");
  });

  it("picks the earliest approval (AP) submission date", async () => {
    const body = {
      meta: { last_updated: "2026-12-18", results: { total: 1 } },
      results: [
        {
          application_number: "NDA000001",
          sponsor_name: "Example",
          submissions: [
            { submission_status: "TA", submission_status_date: "20180101" },
            { submission_status: "AP", submission_status_date: "20200102", submission_type: "ORIG", submission_number: "1" },
            { submission_status: "AP", submission_status_date: "20191231", submission_type: "SUPPL", submission_number: "2" },
          ],
          products: [],
        },
      ],
    };
    const { fetchImpl } = makeFetch([{ match: (url) => url.includes("/drugsfda.json"), body }]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchDrugsFda("example");
    expect(envelope.data?.results[0]?.approvalDate).toBe("2019-12-31");
  });

  it("normalises NDC products and packaging", async () => {
    const { fetchImpl } = makeFetch([{ match: (url) => url.includes("/ndc.json"), body: ndcMetformin }]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchNdc("metformin");
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(NDC_SOURCE);
    const data = envelope.data;
    expect(data?.total).toBe(768);
    expect(envelope.truncated).toBe(true);
    expect(envelope.total).toBe(768);
    expect(data?.lastUpdated).toBe("2026-12-18");
    expect(data?.results).toHaveLength(3);
    const first = data?.results[0];
    expect(first?.productNdc).toBe("82804-148");
    expect(first?.genericName).toBe("METFORMIN HYDROCHLORIDE");
    expect(first?.labelerName).toBe("Proficient Rx LP");
    expect(first?.marketingCategory).toBe("ANDA");
    expect(first?.marketingStartDate).toBe("2016-05-12");
    expect(first?.packaging).toHaveLength(2);
    expect(first?.packaging[0]).toMatchObject({ packageNdc: "82804-148-00", marketingStartDate: "2024-09-20", sample: false });
  });

  it("normalises Orange Book ANDA records for apixaban", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("/orangebook.json"), body: orangeBookApixaban },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchOrangeBook("apixaban");
    expect(envelope.error).toBeUndefined();
    expect(envelope.source).toBe(ORANGEBOOK_SOURCE);
    const first = envelope.data?.results[0];
    expect(envelope.data?.total).toBe(30);
    expect(envelope.truncated).toBe(true);
    expect(envelope.total).toBe(30);
    expect(envelope.data?.lastUpdated).toBe("2026-12-18");
    expect(first?.approvalDate).toBe("2019-12-23");
    expect(first?.products[0]).toMatchObject({
      applicationNumber: "210128",
      applicationType: "A",
      sponsorName: "MYLAN PHARMACEUTICALS INC",
      brandName: "APIXABAN",
      referenceListedDrug: false,
      referenceStandard: false,
      marketingStatus: "DISCONTINUED",
      dosageForm: "TABLET",
      route: "ORAL",
    });
    expect(first?.products[0]?.teCodes).toEqual([]);
    expect(first?.patents).toEqual([]);
    expect(first?.exclusivities).toEqual([]);
  });

  it("normalises Orange Book brand records with patents, use codes, exclusivities and RLD flag", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("/orangebook.json"), body: orangeBookEliquis },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchOrangeBook("apixaban");
    expect(envelope.error).toBeUndefined();
    const data = envelope.data;
    expect(data?.total).toBe(4);
    expect(envelope.truncated).toBe(true);
    expect(envelope.total).toBe(4);
    expect(data?.results).toHaveLength(3);
    const first = data?.results[0];
    expect(first?.approvalDate).toBe("2012-12-28");
    expect(first?.products[0]).toMatchObject({
      applicationNumber: "202155",
      applicationType: "N",
      brandName: "ELIQUIS",
      referenceListedDrug: true,
      referenceStandard: false,
      teCodes: ["AB"],
    });
    expect(first?.patents).toHaveLength(4);
    expect(first?.patents[0]).toEqual({
      patentNumber: "6967208",
      expirationDate: "2026-11-21",
      submissionDate: "2013-01-25",
      drugSubstanceFlag: true,
      drugProductFlag: true,
      useCode: "U-1729",
    });
    expect(first?.patents[1]).toMatchObject({ patentNumber: "6967208*PED", useCode: null, drugSubstanceFlag: false });
    expect(first?.exclusivities).toEqual([
      { code: "NPP", expirationDate: "2028-04-17" },
      { code: "PED", expirationDate: "2028-10-17" },
    ]);
  });

  it("treats openFDA 404 NOT_FOUND as an empty result set, not an error", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("/orangebook.json"), status: 404, body: orangeBookNone },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchOrangeBook("zzzznotadrug");
    expect(envelope.error).toBeUndefined();
    expect(envelope.status).toBeUndefined();
    expect(envelope.data).toEqual({ query: "zzzznotadrug", total: 0, results: [], lastUpdated: null });
    expect(envelope.url).toContain("orangebook.json");
    expect(envelope.fetchedAt).toBe("2026-12-20T10:00:00.000Z");
    expect(envelope.truncated).toBeUndefined();
    expect(envelope.total).toBeUndefined();
  });

  it("keeps a non-NOT_FOUND 404 as an error envelope", async () => {
    const { fetchImpl } = makeFetch([
      {
        match: (url) => url.includes("/orangebook.json"),
        status: 404,
        body: { error: { code: "AUTHENTICATION_ERROR", message: "unknown path or blocked CDN" } },
      },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchOrangeBook("apixaban");
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(404);
    expect(envelope.errorCode).toBe("AUTHENTICATION_ERROR");
    expect(envelope.error).toBe("HTTP 404: unknown path or blocked CDN");
  });

  it("keeps a 404 without an openFDA NOT_FOUND code as an error envelope", async () => {
    const { fetchImpl } = makeFetch([
      {
        match: (url) => url.includes("/drugsfda.json"),
        status: 404,
        body: "<html>404 Not Found</html>",
      },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchDrugsFda("metformin");
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(404);
    expect(envelope.error).toBe("HTTP 404");
    expect(envelope.errorCode).toBeUndefined();
  });

  it("does not mark an untruncated result set", async () => {
    const body = {
      meta: { last_updated: "2026-12-18", results: { total: 2 } },
      results: [
        { application_number: "ANDA000001", sponsor_name: "A", submissions: [], products: [] },
        { application_number: "ANDA000002", sponsor_name: "B", submissions: [], products: [] },
      ],
    };
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("/drugsfda.json"), body },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchDrugsFda("example");
    expect(envelope.error).toBeUndefined();
    expect(envelope.data?.results).toHaveLength(2);
    expect(envelope.truncated).toBeUndefined();
    expect(envelope.total).toBeUndefined();
  });

  it("keeps 5xx responses as error values with the HTTP status", async () => {
    const { fetchImpl } = makeFetch([
      { match: (url) => url.includes("/drugsfda.json"), status: 502, body: { error: { message: "bad gateway" } } },
    ]);
    configureFetcher({ fetchImpl });
    const envelope = await fetchDrugsFda("metformin");
    expect(envelope.data).toBeNull();
    expect(envelope.status).toBe(502);
    expect(envelope.error).toBe("HTTP 502: bad gateway");
  });

  it("rejects an empty query without fetching", async () => {
    const { calls, fetchImpl } = makeFetch([]);
    configureFetcher({ fetchImpl });
    const drugs = await fetchDrugsFda("   ");
    const ndc = await fetchNdc("");
    const orange = await fetchOrangeBook("  ");
    expect(calls).toHaveLength(0);
    expect(drugs.error).toBe("Enter a drug name or ingredient");
    expect(ndc.error).toBe("Enter a drug name or ingredient");
    expect(orange.error).toBe("Enter a drug name or ingredient");
  });

  it("formats FDA dates", () => {
    expect(formatFdaDate("20191223")).toBe("2019-12-23");
    expect(formatFdaDate("2026-12-18")).toBe("2026-12-18");
    expect(formatFdaDate("")).toBeNull();
    expect(formatFdaDate(undefined)).toBeNull();
    expect(formatFdaDate("not a date")).toBeNull();
  });
});
