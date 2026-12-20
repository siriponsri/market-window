// Live browser data layer (D121, LIVE-1). Public entry point for the UI.
export type * from "./types";
export {
  fetchJson,
  configureFetcher,
  resetFetcher,
  clearCache,
  cacheSize,
  localErrorEnvelope,
  type FetchJsonOptions,
  type FetcherConfig,
} from "./fetcher";
export { resolveIngredient, normaliseCandidates, approximateTermUrl, RXNAV_SOURCE } from "./rxnav";
export {
  fetchDrugsFda,
  fetchNdc,
  fetchOrangeBook,
  drugsFdaUrl,
  ndcUrl,
  orangeBookUrl,
  formatFdaDate,
  DRUGSFDA_SOURCE,
  NDC_SOURCE,
  ORANGEBOOK_SOURCE,
} from "./openfda";
export { fetchTrials, trialsUrl, TRIALS_SOURCE } from "./trials";
export {
  fetchScmd,
  discoverMonths,
  buildScmdSql,
  scmdSqlUrl,
  resourceFieldsUrl,
  detectScmdSchema,
  extractScmdFieldIds,
  packageShowUrl,
  parseScmdResourceName,
  sqlLikeTerm,
  extractScmdRecords,
  formatYearMonth,
  SCMD_PACKAGES,
  NHS_SOURCE,
  type ScmdEdition,
  type ScmdSchemaKind,
  type ScmdOptions,
  type DiscoveredMonth,
} from "./nhs";
export {
  dampedEtsForecast,
  forecastSeries,
  seasonalIndices,
  addMonths,
  reportingLagMonths,
  Z80,
  DEFAULT_HORIZON,
  type ForecastOptions,
  type ForecastParams,
  type ForecastPoint,
  type ForecastResult,
  type SeriesPoint,
} from "./forecast";
