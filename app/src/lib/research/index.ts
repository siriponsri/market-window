import pins from "../../../pins.json";

export * from "./contract.ts";
export { sameBinding } from "./reader.ts";

/** Current evidence edition date. Historical queries supply their own earlier cutoff. */
export const RESEARCH_EDITION_AS_OF = pins.researchAsOf;
