// Patent text sources for the locator page: the provider-neutral patent text
// routes via the live Worker client (getClaims/getDescription) or pasted
// patent text. Errors stay in envelopes. The "epo" kind value is kept for
// compatibility; `source` carries the provider name from the envelope.

import { getClaims, getDescription, type EpoTextData } from "../live/epo.ts";
import type { Envelope } from "../live/types.ts";
import { projectPassages, segmentPatentText, type PatentPassage } from "./segment.ts";

export interface PassageSourceInfo {
  kind: "epo" | "paste";
  /** Publication actually used by the patent text service (fallback member when present). */
  used?: string;
  requested?: string;
  source?: string;
  url?: string;
  fetchedAt?: string;
  passageCount: number;
}

export interface EpoPassageResult {
  passages: PatentPassage[];
  source: PassageSourceInfo | null;
  /** Null on success; carries data when a partial fetch still produced passages. */
  error: Envelope<EpoTextData> | null;
}

/** Passages from pasted patent text. */
export function passagesFromPasted(raw: string): PatentPassage[] {
  if (!raw || !raw.trim()) return [];
  return projectPassages(segmentPatentText(raw));
}

function listOrText(list: readonly string[] | undefined, text: string, kind: "claims" | "description"): string[] {
  if (Array.isArray(list) && list.some((item) => typeof item === "string" && item.trim())) {
    return list.filter((item) => typeof item === "string" && item.trim());
  }
  if (!text || !text.trim()) return [];
  const parsed = segmentPatentText(text);
  const result = kind === "claims" ? parsed.claims : parsed.description;
  return result ? [...result] : [];
}

/** Build projected passages from the claims and description text payloads. */
export function passagesFromEpo(
  claims: EpoTextData | null | undefined,
  description: EpoTextData | null | undefined,
): PatentPassage[] {
  const claimsList = claims ? listOrText(claims.paragraphs, claims.text, "claims") : [];
  const descriptionList = description ? listOrText(description.paragraphs, description.text, "description") : [];
  if (claimsList.length === 0 && descriptionList.length === 0) return [];
  return projectPassages({ claims: claimsList, description: descriptionList });
}

export function sourceFromPaste(passages: readonly PatentPassage[]): PassageSourceInfo {
  return { kind: "paste", passageCount: passages.length };
}

/** Fetch claims and description for a publication and project them into passages. */
export async function loadEpoPassages(pub: string): Promise<EpoPassageResult> {
  const id = (pub ?? "").trim();
  if (!id) return { passages: [], source: null, error: null };
  const [claimsEnv, descriptionEnv] = await Promise.all([getClaims(id), getDescription(id)]);
  const passages = passagesFromEpo(claimsEnv.data, descriptionEnv.data);
  const okEnv = claimsEnv.data ? claimsEnv : descriptionEnv.data ? descriptionEnv : null;
  const source: PassageSourceInfo | null = okEnv
    ? {
        kind: "epo",
        used: claimsEnv.data?.used ?? descriptionEnv.data?.used ?? id,
        requested: claimsEnv.data?.requested ?? descriptionEnv.data?.requested ?? id,
        source: okEnv.source,
        url: okEnv.url,
        fetchedAt: okEnv.fetchedAt,
        passageCount: passages.length,
      }
    : null;
  let error: Envelope<EpoTextData> | null = claimsEnv.error ? claimsEnv : descriptionEnv.error ? descriptionEnv : null;
  if (error && passages.length > 0 && !error.data) {
    error = { ...error, data: claimsEnv.data ?? descriptionEnv.data };
  }
  return { passages, source, error };
}
