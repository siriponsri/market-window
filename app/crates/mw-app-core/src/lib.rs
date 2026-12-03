//! Command layer for Market Window. It opens a pack through `mw-pack` (byte, rights, source and
//! disclosure verification) and returns typed views. The web reader in `src/lib/view.ts` returns
//! the same JSON for the same inputs; `scripts/parity.mjs` compares them.
//!
//! Only the default projection is visible: identity, M3 claims and the sources they reach.

use mw_pack::{Kind, Pack, sha256};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

pub use mw_pack::Result;
mod replay;
pub mod g3;
pub mod research;
pub mod workflow;
pub use replay::{ReplayCaseView, ReplayListView, ReplayRevealView, ReplaySession};

pub const SEARCH_LIMIT: usize = 50;
pub const QUEUE_PREVIEW: usize = 10;
const MAX_MANIFEST: u64 = 16 * 1024;

#[derive(Serialize, Debug, PartialEq)]
pub struct PackSummary {
    pub release_id: String,
    pub release_version: String,
    pub kind: &'static str,
    pub cutoff: String,
    pub jurisdiction: String,
    pub endpoint: String,
    pub outcome_status: String,
    pub manifest_sha256: String,
    pub roster_size: usize,
    pub capacity: usize,
    pub horizons: Vec<HorizonEnd>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct HorizonEnd {
    pub months: u8,
    pub ends_on: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct SearchHit {
    pub drug_id: String,
    pub display_name: String,
    pub normalized_names: Vec<String>,
    pub active_moiety_unii: Vec<String>,
    pub matched_alias: Option<String>,
    pub rank_24: usize,
    pub budget_24: &'static str,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct SearchResult {
    pub query: String,
    pub mode: &'static str,
    pub total: usize,
    pub hits: Vec<SearchHit>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct M3 {
    pub native: f64,
    pub calibrated: f64,
    pub inclusion_probability: f64,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct HorizonView {
    pub months: u8,
    pub ends_on: String,
    pub roster_size: usize,
    pub capacity: usize,
    pub rank: usize,
    pub budget: &'static str,
    pub m3: M3,
    pub cite: usize,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct RightsView {
    pub id: String,
    pub license: String,
    pub terms_url: String,
    pub attribution: String,
}

#[derive(Serialize, Debug)]
pub struct Citation {
    pub n: usize,
    pub claim_id: String,
    pub locator: String,
    pub role: mw_pack::Role,
    pub verification: mw_pack::Verification,
    pub source: mw_pack::Source,
    pub rights: RightsView,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct ReleaseView {
    pub release_id: String,
    pub release_version: String,
    pub kind: &'static str,
    pub cutoff: String,
    pub jurisdiction: String,
    pub endpoint: String,
    pub outcome_status: String,
    pub manifest_sha256: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct DrugView {
    pub drug_id: String,
    pub display_name: String,
    pub normalized_names: Vec<String>,
    pub active_moiety_unii: Vec<String>,
    pub nda_ids: Vec<String>,
    pub aliases: Vec<String>,
    pub alias_total: usize,
    pub name_cite: Option<usize>,
    pub salt: Option<String>,
    pub route: Option<String>,
    pub form: Option<String>,
    pub strength: Option<String>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct WindowView {
    pub cutoff: String,
    pub last_supported: String,
    pub horizons: Vec<HorizonEnd>,
}

#[derive(Serialize, Debug)]
pub struct DossierView {
    pub release: ReleaseView,
    pub drug: DrugView,
    pub window: WindowView,
    pub horizons: Vec<HorizonView>,
    pub citations: Vec<Citation>,
}

fn kind_name(kind: Kind) -> &'static str {
    match kind {
        Kind::TrackA => "track_a",
        Kind::HistoricalFixture => "historical_fixture",
        Kind::Replay => "replay",
    }
}

fn normalize_search(query: &str) -> String {
    query.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()
}

fn budget_of(probability: f64) -> &'static str {
    if probability == 1.0 {
        "inside"
    } else if probability > 0.0 {
        "boundary"
    } else {
        "outside"
    }
}

/// Parse the trusted allow-list of manifest hashes (`app/pins.json`).
pub fn pins_from_json(text: &str) -> Result<Vec<String>> {
    let value: serde_json::Value = serde_json::from_str(text)?;
    let packs = value
        .get("packs")
        .and_then(|packs| packs.as_object())
        .ok_or("pins.json has no packs")?;
    packs
        .values()
        .map(|pin| {
            pin.as_str()
                .map(str::to_owned)
                .ok_or_else(|| "pin is not a string".into())
        })
        .collect()
}

/// A verified pack with its identity index and M3 rank maps.
pub struct Session {
    pack: Pack,
    index: HashMap<String, usize>,
    ranks: [HashMap<String, usize>; 2],
}

impl Session {
    /// Open a pack only if its manifest bytes hash to one of the trusted pins.
    pub fn open(dir: impl AsRef<Path>, pins: &[String]) -> Result<Self> {
        let dir = dir.as_ref();
        let manifest = dir.join("manifest.json");
        let meta = fs::metadata(&manifest)?;
        if meta.len() > MAX_MANIFEST {
            return Err("Manifest exceeds size limit".into());
        }
        let hash = sha256(&fs::read(&manifest)?);
        if !pins.contains(&hash) {
            return Err("Trusted manifest SHA-256 mismatch".into());
        }
        Self::from_pack(Pack::open(dir, &hash)?)
    }

    fn from_pack(pack: Pack) -> Result<Self> {
        let index = pack
            .identities()
            .iter()
            .enumerate()
            .map(|(i, id)| (id.drug_id.clone(), i))
            .collect();
        let rank_map = |months: u8| -> Result<HashMap<String, usize>> {
            let forecast = pack.forecast(months).ok_or("Missing horizon")?;
            let mut rows: Vec<_> = forecast
                .rows
                .iter()
                .map(|row| (&row.drug_id, row.claims.m3.native))
                .collect();
            rows.sort_by(|a, b| {
                b.1.partial_cmp(&a.1)
                    .expect("verified score")
                    .then_with(|| a.0.cmp(b.0))
            });
            let mut ranks = HashMap::new();
            let mut above = 0;
            for group in rows.chunk_by(|a, b| a.1 == b.1) {
                for (key, _) in group {
                    ranks.insert((*key).clone(), above + 1);
                }
                above += group.len();
            }
            Ok(ranks)
        };
        let ranks = [rank_map(12)?, rank_map(24)?];
        Ok(Self { pack, index, ranks })
    }

    pub fn pack(&self) -> &Pack {
        &self.pack
    }

    pub fn summary(&self) -> PackSummary {
        let meta = self.pack.metadata();
        PackSummary {
            release_id: meta.release_id.clone(),
            release_version: meta.release_version.clone(),
            kind: kind_name(meta.kind),
            cutoff: meta.cutoff.clone(),
            jurisdiction: meta.jurisdiction.clone(),
            endpoint: meta.endpoint.clone(),
            outcome_status: meta.outcome_status.clone(),
            manifest_sha256: self.pack.manifest_sha256().to_owned(),
            roster_size: self.pack.identities().len(),
            capacity: self.pack.queue(12).map_or(0, |queue| queue.capacity),
            horizons: meta
                .horizons
                .iter()
                .map(|h| HorizonEnd { months: h.months, ends_on: h.ends_on.clone() })
                .collect(),
        }
    }

    fn records<'a>(&'a self, row: &'a mw_pack::Identity) -> impl Iterator<Item = &'a mw_pack::SubstanceNames> {
        row.active_moiety_unii.iter().filter_map(|unii| self.pack.name_catalog()?.substance(unii))
    }

    fn hit(&self, drug_id: &str, query: &str) -> SearchHit {
        let at = self.index[drug_id];
        let id = &self.pack.identities()[at];
        let claim = &self.pack.forecast(24).expect("verified horizon").rows[at].claims.m3;
        let display_name = self.pack.display_name(drug_id).expect("verified identity");
        let matched_alias = if normalize_search(&display_name).contains(query) {
            None
        } else {
            self.records(id).flat_map(|record| &record.synonyms).filter_map(|alias| {
                let name = normalize_search(&alias.name);
                let grade = if name == query { 0 } else if name.starts_with(query) { 1 }
                    else if name.contains(query) { 2 } else { return None };
                Some((grade, &alias.name))
            }).min_by_key(|(grade, _)| *grade).map(|(_, name)| name.clone())
        };
        SearchHit {
            drug_id: id.drug_id.clone(),
            display_name,
            normalized_names: id.normalized_names.clone(),
            active_moiety_unii: id.active_moiety_unii.clone(),
            matched_alias,
            rank_24: self.ranks[1][drug_id],
            budget_24: budget_of(claim.inclusion_probability),
        }
    }

    /// Empty query lists the head of the 24 month M3 queue. Otherwise match name, UNII or drug ID.
    pub fn search(&self, query: &str) -> SearchResult {
        let q = normalize_search(query);
        if q.is_empty() {
            let queue = self.pack.queue(24).expect("verified horizon");
            return SearchResult {
                query: String::new(),
                mode: "queue",
                total: queue.slots.len(),
                hits: queue
                    .slots
                    .iter()
                    .take(QUEUE_PREVIEW)
                    .map(|slot| self.hit(&slot.drug_id, ""))
                    .collect(),
            };
        }
        let hits = self.pack.search_identities(&q);
        let total = hits.len();
        let hits = hits.iter().take(SEARCH_LIMIT).map(|row| self.hit(&row.drug_id, &q)).collect();
        SearchResult { query: q, mode: "search", total, hits }
    }

    fn rights(&self, id: &str) -> RightsView {
        let entry = self
            .pack
            .rights()
            .fields
            .iter()
            .find(|entry| entry.id == id)
            .expect("verified rights groups");
        RightsView {
            id: entry.id.clone(),
            license: entry.license.clone(),
            terms_url: entry.terms_url.clone(),
            attribution: entry.attribution.clone(),
        }
    }

    fn citation(&self, n: usize, evidence: &mw_pack::Evidence, rights: &str) -> Citation {
        let source = self
            .pack
            .metadata()
            .sources
            .iter()
            .find(|source| source.source_id == evidence.source_id)
            .expect("verified source inventory");
        Citation {
            n,
            claim_id: evidence.claim_id.clone(),
            locator: evidence.locator.clone(),
            role: evidence.role,
            verification: evidence.verification,
            source: clone_source(source),
            rights: self.rights(rights),
        }
    }

    pub fn dossier(&self, drug_id: &str) -> Option<DossierView> {
        let at = *self.index.get(drug_id)?;
        let id = &self.pack.identities()[at];
        let summary = self.summary();
        let mut citations = vec![
            self.citation(1, &id.evidence.roster, "project"),
            self.citation(2, &id.evidence.applications, "identity"),
        ];
        let mut horizons = Vec::new();
        for (i, months) in [12u8, 24].into_iter().enumerate() {
            let claim = &self.pack.forecast(months).expect("verified horizon").rows[at].claims.m3;
            let n = citations.len() + 1;
            citations.push(self.citation(n, &claim.evidence, "project"));
            let horizon = &self.pack.metadata().horizons[i];
            horizons.push(HorizonView {
                months,
                ends_on: horizon.ends_on.clone(),
                roster_size: self.pack.identities().len(),
                capacity: self.pack.queue(months).expect("verified horizon").capacity,
                rank: self.ranks[i][drug_id],
                budget: budget_of(claim.inclusion_probability),
                m3: M3 {
                    native: claim.native,
                    calibrated: claim.calibrated,
                    inclusion_probability: claim.inclusion_probability,
                },
                cite: n,
            });
        }
        let mut seen = std::collections::HashSet::new();
        let aliases: Vec<_> = self.records(id).flat_map(|record| &record.synonyms)
            .filter(|alias| seen.insert(alias.name.as_str())).collect();
        let first_aliases: Vec<_> = aliases.iter().take(5).cloned().collect();
        let mut lines: Vec<_> = self.records(id).map(|record| record.preferred_line).collect();
        let name_cite = self.pack.name_catalog().filter(|_| !lines.is_empty()).map(|catalog| {
            lines.extend(first_aliases.iter().map(|alias| alias.line));
            let n = citations.len() + 1;
            citations.push(Citation {
                n,
                claim_id: format!("fda-unii-names/{drug_id}"),
                locator: lines.iter().map(|line| format!("line:{line}")).collect::<Vec<_>>().join(", "),
                role: mw_pack::Role::Observed,
                verification: mw_pack::Verification::HashMatched,
                source: clone_source(&catalog.source),
                rights: self.rights("fda-unii-names"),
            });
            n
        });
        Some(DossierView {
            release: ReleaseView {
                release_id: summary.release_id,
                release_version: summary.release_version,
                kind: summary.kind,
                cutoff: summary.cutoff.clone(),
                jurisdiction: summary.jurisdiction,
                endpoint: summary.endpoint,
                outcome_status: summary.outcome_status,
                manifest_sha256: summary.manifest_sha256,
            },
            drug: DrugView {
                drug_id: id.drug_id.clone(),
                display_name: self.pack.display_name(drug_id).expect("verified identity"),
                normalized_names: id.normalized_names.clone(),
                active_moiety_unii: id.active_moiety_unii.clone(),
                nda_ids: id.nda_ids.clone(),
                aliases: first_aliases.iter().map(|alias| alias.name.clone()).collect(),
                alias_total: aliases.len(),
                name_cite,
                salt: None,
                route: None,
                form: None,
                strength: None,
            },
            window: WindowView {
                cutoff: summary.cutoff,
                last_supported: self.pack.metadata().horizons[1].ends_on.clone(),
                horizons: summary.horizons,
            },
            horizons,
            citations,
        })
    }
}

fn clone_source(source: &mw_pack::Source) -> mw_pack::Source {
    // Source derives Deserialize and Serialize only, so rebuild it through its JSON form.
    serde_json::from_value(serde_json::to_value(source).expect("serializable source"))
        .expect("round-trip source")
}

#[cfg(test)]
mod tests;
