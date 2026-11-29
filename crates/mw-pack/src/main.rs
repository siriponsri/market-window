use mw_pack::{Pack, Result, Store};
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
        let queue = pack.queue(horizon.months).expect("verified horizon");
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
        [cmd, pack, pin, reveal, reveal_pin, drug, months] if cmd == "reveal" => {
            let pack = Pack::open(pack, pin)?;
            let payload = pack.reveal(reveal, reveal_pin, drug, months.parse()?)?;
            println!("{}", serde_json::to_string(&payload)?);
        }
        _ => return Err("Usage: mw-pack verify PACK PIN | activate STORE PACK PIN | active STORE | rollback STORE | reveal PACK PIN REVEAL REVEAL_PIN DRUG MONTHS".into()),
    }
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
