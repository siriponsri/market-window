fn main() {
    println!("cargo:rerun-if-env-changed=MW_GNU_LINK_SPECS");
    if std::env::var("TARGET").is_ok_and(|target| target == "x86_64-pc-windows-gnu") {
        if let Some(specs) = std::env::var_os("MW_GNU_LINK_SPECS") {
            let specs = std::path::PathBuf::from(specs);
            println!("cargo:rerun-if-changed={}", specs.display());
            // WinLibs may inject a second manifest. Keep Tauri's manifest and icons.
            println!("cargo:rustc-link-arg-bin=market-window=-specs={}", specs.display());
        }
    }
    tauri_build::build();
}
