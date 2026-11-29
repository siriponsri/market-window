use crate::{Identity, Result, RightsEntry, Source, require, verify_dates};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

const ARCHIVE: &str = "c63082f452eed6a172bc90a9a09ef54e298373edfca790c82237997b5edf874e";
const MEMBER: &str = "8269172c761da300aa26f3a0e4718d961771058dc9fe880ee0c92b317e62fb59";
const EDITION: &str = "2026-08-04";

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct NameCatalog {
    pub source: Source,
    pub archive_sha256: String,
    pub rows: Vec<SubstanceNames>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct SubstanceNames {
    pub unii: String,
    pub preferred_name: String,
    pub preferred_line: u32,
    pub synonyms: Vec<Synonym>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Synonym {
    pub name: String,
    pub line: u32,
}

impl NameCatalog {
    pub fn substance(&self, unii: &str) -> Option<&SubstanceNames> {
        self.rows
            .binary_search_by_key(&unii, |record| record.unii.as_str())
            .ok()
            .map(|index| &self.rows[index])
    }
}

fn valid_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 2048
        && name.trim() == name
        && !name.chars().any(char::is_control)
}

pub(crate) fn verify_catalog(
    raw: &[u8],
    identities: &[Identity],
    cutoff: &str,
) -> Result<NameCatalog> {
    let catalog: NameCatalog = serde_json::from_slice(raw)?;
    let src = &catalog.source;
    verify_dates(src)?;
    require(
        catalog.archive_sha256 == ARCHIVE
            && src.source_id == "fda-unii-names"
            && src.member == "UNII_Names_4Aug2026.txt"
            && src.edition == EDITION
            && src.issuer == "US FDA / GSRS"
            && src.canonical_url.as_deref()
                == Some("https://precision.fda.gov/uniisearch/archive/latest/UNIIs.zip")
            && src.published_on == EDITION
            && src.evidence_through == EDITION
            && src.published_on.as_str() <= cutoff
            && src.sha256 == MEMBER,
        "Unpinned FDA UNII names edition",
    )?;
    let expected: BTreeSet<_> = identities
        .iter()
        .flat_map(|row| row.active_moiety_unii.iter().map(String::as_str))
        .collect();
    require(
        catalog
            .rows
            .iter()
            .map(|row| row.unii.as_str())
            .eq(expected),
        "UNII names do not match the frozen identity components",
    )?;
    for row in &catalog.rows {
        require(
            valid_name(&row.preferred_name)
                && row.preferred_line >= 2
                && row
                    .synonyms
                    .windows(2)
                    .all(|pair| pair[0].name < pair[1].name)
                && row.synonyms.iter().all(|alias| {
                    valid_name(&alias.name)
                        && alias.line >= 2
                        && normalize(&alias.name) != normalize(&row.preferred_name)
                }),
            format!("Invalid UNII name or source locator for {}", row.unii),
        )?;
    }
    Ok(catalog)
}

pub(crate) fn verify_rights(entry: &RightsEntry) -> Result<()> {
    require(
        entry.id == "fda-unii-names"
            && entry.fields == ["names.json#*"]
            && entry.license == "Public Domain and CC0-1.0"
            && entry.terms_url == "https://open.fda.gov/data/unii/"
            && entry.attribution == "US FDA Global Substance Registration System."
            && entry.redistribution
            && entry.commercial_use,
        "Invalid FDA UNII names rights",
    )
}

fn normalize(text: &str) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

fn substances<'a>(
    row: &'a Identity,
    catalog: Option<&'a NameCatalog>,
) -> impl Iterator<Item = &'a SubstanceNames> {
    row.active_moiety_unii
        .iter()
        .filter_map(move |unii| catalog?.substance(unii))
}

pub(crate) fn display_name(row: &Identity, catalog: Option<&NameCatalog>) -> String {
    if catalog.is_none() {
        return if row.normalized_names.is_empty() {
            row.drug_id.clone()
        } else {
            row.normalized_names.join(" + ")
        };
    }
    row.drug_id
        .split('|')
        .map(|part| {
            if let Some(unii) = part.strip_prefix("U:") {
                return catalog
                    .and_then(|names| names.substance(unii))
                    .map_or(unii, |record| record.preferred_name.as_str());
            }
            part.strip_prefix("E:").unwrap_or(part)
        })
        .collect::<Vec<_>>()
        .join(" + ")
}

pub(crate) fn search<'a>(
    query: &str,
    identities: &'a [Identity],
    catalog: Option<&'a NameCatalog>,
) -> Vec<&'a Identity> {
    let query = normalize(query);
    if query.is_empty() {
        return Vec::new();
    }
    let mut hits: Vec<_> = identities
        .iter()
        .filter_map(|row| {
            let display = display_name(row, catalog);
            let aliases = substances(row, catalog).flat_map(|substance| {
                std::iter::once(substance.preferred_name.as_str())
                    .chain(substance.synonyms.iter().map(|alias| alias.name.as_str()))
            });
            let names = [row.drug_id.as_str(), display.as_str()]
                .into_iter()
                .chain(row.active_moiety_unii.iter().map(String::as_str))
                .chain(row.normalized_names.iter().map(String::as_str))
                .chain(aliases);
            let grade = names
                .filter_map(|name| {
                    let name = normalize(name);
                    if name == query {
                        Some(0)
                    } else if name.starts_with(&query) {
                        Some(1)
                    } else if name.contains(&query) {
                        Some(2)
                    } else {
                        None
                    }
                })
                .min()?;
            Some((grade, row))
        })
        .collect();
    hits.sort_by(|(grade_a, a), (grade_b, b)| {
        grade_a.cmp(grade_b).then_with(|| a.drug_id.cmp(&b.drug_id))
    });
    hits.into_iter().map(|(_, row)| row).collect()
}
