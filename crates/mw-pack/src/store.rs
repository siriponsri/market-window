use crate::{Pack, Result, check_dir, is_digest, read_regular, require};
use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

const STATE: &str = "state.json";
const STATE_CAP: u64 = 1024;

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct State {
    active: String,
    previous: Option<String>,
}

struct Stage(PathBuf);

impl Stage {
    fn create(parent: &Path) -> Result<Self> {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let epoch = SystemTime::now().duration_since(UNIX_EPOCH)?.as_nanos();
        let counter = COUNTER.fetch_add(1, Ordering::Relaxed);
        let path = parent.join(format!(
            ".mw-stage-{}-{epoch}-{counter}",
            std::process::id()
        ));
        fs::create_dir(&path)?;
        Ok(Self(path))
    }
}

impl Drop for Stage {
    fn drop(&mut self) {
        // Only the temporary directory created by this invocation is removed.
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn write_new(path: &Path, bytes: &[u8]) -> Result<()> {
    let mut file = File::create_new(path)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    Ok(())
}

/// A local, single-volume store. Pack directories are immutable and addressed by manifest SHA-256.
pub struct Store {
    root: PathBuf,
}

impl Store {
    pub fn new(root: impl Into<PathBuf>) -> Result<Self> {
        let root = root.into();
        fs::create_dir_all(&root)?;
        check_dir(&root)?;
        fs::create_dir_all(root.join("packs"))?;
        check_dir(&root.join("packs"))?;
        Ok(Self { root })
    }

    fn lock_file(&self) -> Result<File> {
        Ok(OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(self.root.join("writer.lock"))?)
    }

    fn state(&self) -> Result<Option<State>> {
        let pointer = self.root.join(STATE);
        match fs::symlink_metadata(&pointer) {
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
            result => {
                result?;
            }
        }
        let state: State = serde_json::from_slice(&read_regular(&pointer, STATE_CAP)?)?;
        require(
            is_digest(&state.active)
                && state
                    .previous
                    .as_deref()
                    .is_none_or(|pin| is_digest(pin) && pin != state.active),
            "Invalid active pointer",
        )?;
        Ok(Some(state))
    }

    fn write_state(&self, state: &State) -> Result<()> {
        let stage = Stage::create(&self.root)?;
        let next = stage.0.join(STATE);
        write_new(&next, &serde_json::to_vec(state)?)?;
        fs::rename(next, self.root.join(STATE))?;
        Ok(())
    }

    fn installed(&self, pin: &str) -> Result<Pack> {
        Pack::open(self.root.join("packs").join(pin), pin)
    }

    pub fn active(&self) -> Result<Option<Pack>> {
        let lock = self.lock_file()?;
        lock.lock_shared()?;
        self.state()?
            .map(|state| self.installed(&state.active))
            .transpose()
    }

    /// Verify a candidate before copying the checked bytes and replacing the active pointer.
    pub fn activate(&self, candidate: impl AsRef<Path>, pin: &str) -> Result<Pack> {
        let pack = Pack::open(candidate, pin)?;
        let lock = self.lock_file()?;
        lock.lock()?;
        let state = self.state()?;
        if state.as_ref().is_some_and(|state| state.active == pin) {
            return self.installed(pin);
        }
        if let Some(ref old) = state {
            self.installed(&old.active)?;
        }

        let installed = self.root.join("packs").join(pin);
        match fs::symlink_metadata(&installed) {
            Ok(_) => {
                self.installed(pin)?;
            }
            Err(error) if error.kind() == ErrorKind::NotFound => {
                let stage = Stage::create(&self.root)?;
                let staging_pack = stage.0.join("pack");
                fs::create_dir(&staging_pack)?;
                for (name, bytes) in &pack.bytes {
                    write_new(&staging_pack.join(name), bytes)?;
                }
                Pack::open(&staging_pack, pin)?;
                fs::rename(staging_pack, installed)?;
            }
            Err(error) => return Err(error.into()),
        }
        self.write_state(&State {
            active: pin.to_owned(),
            previous: state.map(|old| old.active),
        })?;
        Ok(pack)
    }

    /// Reverify the previous pack and atomically swap the two pointers.
    pub fn rollback(&self) -> Result<Pack> {
        let lock = self.lock_file()?;
        lock.lock()?;
        let state = self.state()?.ok_or("No active pack")?;
        let previous = state.previous.ok_or("No previous pack")?;
        let pack = self.installed(&previous)?;
        self.write_state(&State {
            active: previous,
            previous: Some(state.active),
        })?;
        Ok(pack)
    }
}
