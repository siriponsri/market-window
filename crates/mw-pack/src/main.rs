use mw_pack::{Kind, Pack, Result, Store};
use serde_json::json;
use std::env;

fn report(pack: &Pack) {
    let meta = pack.metadata();
    println!(
        "release={} version={} manifest_sha256={}",
        meta.release_id,
        meta.release_version,
        pack.manifest_sha256()
    );
    for horizon in &meta.horizons {
        let Some(queue) = pack.queue(horizon.months) else {
            println!(
                "{}m replay_cases={} ends_on={}",
                horizon.months,
                pack.replay_cases().len(),
                horizon.ends_on
            );
            continue;
        };
        println!(
            "{}m drugs={} slots={} positive_weight_rows={} ends_on={}",
            horizon.months,
            pack.identities().len(),
            queue.capacity,
            queue.slots.len(),
            horizon.ends_on
        );
    }
}

fn run() -> Result<()> {
    let args: Vec<String> = env::args().skip(1).collect();
    match args.as_slice() {
        [cmd, pack, pin] if cmd == "verify" => report(&Pack::open(pack, pin)?),
        [cmd, store, pack, pin] if cmd == "activate" => report(&Store::new(store)?.activate(pack, pin)?),
        [cmd, store] if cmd == "active" => report(&Store::new(store)?.active()?.ok_or("No active pack")?),
        [cmd, store] if cmd == "rollback" => report(&Store::new(store)?.rollback()?),
        [cmd, pack, pin, query] if cmd == "search" => {
            let pack = Pack::open(pack, pin)?;
            let hits: Vec<_> = pack.search_identities(query).into_iter().map(|row| {
                json!({"drug_id": row.drug_id, "display_name": pack.display_name(&row.drug_id)})
            }).collect();
            println!("{}", serde_json::to_string(&hits)?);
        }
        [cmd, pack, pin, drug] if cmd == "case" => {
            let pack = Pack::open(pack, pin)?;
            let case = pack.replay_case(drug).ok_or("Unknown replay identity")?;
            let meta = pack.metadata();
            let sources: Vec<_> = meta.sources.iter().filter(|source| {
                [&case.products_evidence, &case.patent_evidence].iter()
                    .any(|claim| claim.source_id == source.source_id)
            }).collect();
            println!("{}", json!({"case": case, "cutoff": meta.cutoff, "horizon_months": meta.horizons[0].months,
                "ends_on": meta.horizons[0].ends_on, "sources": sources, "rights": pack.rights().fields}));
        }
        [cmd, pack, pin, reveal, reveal_pin, drug, months] if cmd == "reveal" => {
            let pack = Pack::open(pack, pin)?;
            let months = months.parse()?;
            if pack.metadata().kind == Kind::Replay {
                println!("{}", serde_json::to_string(&pack.reveal_replay(reveal, reveal_pin, drug, months)?)?);
            } else {
                println!("{}", serde_json::to_string(&pack.reveal(reveal, reveal_pin, drug, months)?)?);
            }
        }
        _ => return Err("Usage: mw-pack verify PACK PIN | activate STORE PACK PIN | active STORE | rollback STORE | search PACK PIN QUERY | case PACK PIN DRUG | reveal PACK PIN REVEAL REVEAL_PIN DRUG MONTHS".into()),
    }
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
