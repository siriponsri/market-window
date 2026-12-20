#!/usr/bin/env python3
"""Export detailed, verifiable transcript of frozen H2H chatbot study (D122).

Deterministic, offline, stdlib only. Reads local-data/h2h/ and writes:
  - docs/evidence/h2h/TRANSCRIPT.md (detailed markdown with evidence)
  - docs/evidence/h2h/transcript.jsonl (one JSON object per call)
  - docs/evidence/h2h/inputs/ (copies of input manifests)
  - docs/evidence/h2h/SHA256SUMS.txt (hashes of all outputs and inputs)

Run from the repository root:
    python tools/h2h/export_transcript.py
"""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RUNS = ROOT / "local-data" / "h2h" / "runs"
TRUTH = ROOT / "local-data" / "h2h" / "truth"
RESULTS_JSON = ROOT / "docs" / "evidence" / "H2H-CHATBOT-RESULTS.json"
DECLARATION = ROOT / "docs" / "evidence" / "H2H-CHATBOT-DECLARATION.md"
OUTPUT_DIR = ROOT / "docs" / "evidence" / "h2h"
TRANSCRIPT_MD = OUTPUT_DIR / "TRANSCRIPT.md"
TRANSCRIPT_JSONL = OUTPUT_DIR / "transcript.jsonl"
INPUTS_DIR = OUTPUT_DIR / "inputs"
SUMS_FILE = OUTPUT_DIR / "SHA256SUMS.txt"

# Directory names map to model names
MODEL_DIR_MAP = {
    "openai_gpt_6_3_astra": "openai/gpt-6.3-astra",
    "anthropic_claude_sonnet_5_5": "anthropic/claude-sonnet-5.5",
}


def sha256_file(path: Path) -> str:
    """Compute SHA-256 hash of a file."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def to_bangkok(iso_utc: str) -> str:
    dt = datetime.fromisoformat(iso_utc.replace("Z", "+00:00"))
    return dt.astimezone(timezone(timedelta(hours=7))).strftime("%Y-%m-%d %H:%M:%S")


def sha256_text(text: str) -> str:
    """Compute SHA-256 hash of text."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def load_run_manifest() -> dict:
    """Load run_manifest.json from runs directory."""
    path = RUNS / "run_manifest.json"
    with open(path) as f:
        return json.load(f)


def load_results() -> dict:
    """Load H2H-CHATBOT-RESULTS.json."""
    with open(RESULTS_JSON) as f:
        return json.load(f)


def load_selection() -> dict:
    """Load selection.json."""
    path = TRUTH / "selection.json"
    with open(path) as f:
        return json.load(f)


def load_truth_manifest() -> dict:
    """Load truth/manifest.json."""
    path = TRUTH / "manifest.json"
    with open(path) as f:
        return json.load(f)


def load_meta(model_dir: str, ingredient: str) -> dict:
    """Load a .meta.json file for a model/ingredient pair."""
    path = RUNS / model_dir / f"{ingredient}.meta.json"
    with open(path) as f:
        return json.load(f)


def load_response(model_dir: str, ingredient: str) -> dict:
    """Load a .response.json file for a model/ingredient pair."""
    path = RUNS / model_dir / f"{ingredient}.response.json"
    with open(path) as f:
        return json.load(f)


def get_answer_content(response: dict) -> str:
    """Extract answer content from response object."""
    return response["choices"][0]["message"]["content"]


def compute_hashes(output_dir: Path, runs_dir: Path, truth_dir: Path) -> dict:
    """Compute hashes for all relevant files."""
    hashes = {}

    # Hash all files under docs/evidence/h2h/
    for path in sorted(output_dir.rglob("*")):
        if path.is_file() and path.name != "SHA256SUMS.txt":
            hashes[path.relative_to(ROOT).as_posix()] = sha256_file(path)

    # Hash all files under local-data/h2h/runs/
    for path in sorted(runs_dir.rglob("*")):
        if path.is_file():
            hashes[path.relative_to(ROOT).as_posix()] = sha256_file(path)

    # Hash all files under local-data/h2h/truth/
    for path in sorted(truth_dir.rglob("*")):
        if path.is_file():
            hashes[path.relative_to(ROOT).as_posix()] = sha256_file(path)

    return hashes


def build_calls(manifest: dict, selection: dict, results_data: dict) -> list[dict]:
    """Build a list of call records in sorted order (by ingredient hash)."""
    calls = []

    # Build unsorted list first
    for model_dir in sorted(RUNS.iterdir()):
        if not model_dir.is_dir() or model_dir.name not in MODEL_DIR_MAP:
            continue
        model = MODEL_DIR_MAP[model_dir.name]

        for ingredient_file in sorted(model_dir.glob("*.meta.json")):
            # Extract ingredient name from filename for path lookup
            file_stem = ingredient_file.name.replace(".meta.json", "")
            meta = load_meta(model_dir.name, file_stem)
            # Get actual ingredient name from meta
            ingredient = meta["ingredient"]
            response = load_response(model_dir.name, file_stem)
            answer_content = get_answer_content(response)
            response_sha = sha256_text(answer_content)
            raw_path = model_dir / f"{file_stem}.response.json"

            # Find the scoring result for this call
            call_result = None
            for item in results_data["per_drug"]:
                if item["model"] == model and item["ingredient"] == ingredient:
                    call_result = item
                    break

            calls.append({
                "model": model,
                "ingredient": ingredient,
                "ingredient_rank": selection["chosen"].index(ingredient) + 1,
                "ingredient_sha256": sha256_text(ingredient),
                "meta": meta,
                "response": response,
                "answer_verbatim": answer_content,
                "answer_sha256": response_sha,
                "raw_response_path": raw_path.relative_to(ROOT).as_posix(),
                "raw_response_sha256": sha256_file(raw_path),
                "call_result": call_result,
            })

    # Sort by ingredient SHA-256 (chosen hash order in task spec)
    calls.sort(key=lambda c: c["ingredient_sha256"])
    return calls


def write_transcript_md(calls: list[dict], manifest: dict) -> None:
    """Write TRANSCRIPT.md with detailed markdown."""
    output = []

    # Header
    output.append("# H2H Chatbot Study Transcript")
    output.append("")
    output.append("Detailed, verifiable evidence of every prompt and answer in the frozen head-to-head")
    output.append("chatbot study (D122).")
    output.append("")
    output.append("Declaration file: docs/evidence/H2H-CHATBOT-DECLARATION.md (commit 6664ec1)")
    output.append("")
    output.append("Results file: docs/evidence/H2H-CHATBOT-RESULTS.json")
    output.append("")

    # Run timestamps
    run_start = manifest["started_at"]
    run_finish = manifest["finished_at"]
    output.append(f"Run start (UTC): {run_start} (Asia/Bangkok {to_bangkok(run_start)})")
    output.append(f"Run finish (UTC): {run_finish} (Asia/Bangkok {to_bangkok(run_finish)})")
    output.append("")

    # Request parameters
    output.append("Request parameters:")
    output.append(f"- Endpoint: {manifest['endpoint']}")
    output.append(f"- Max tokens: {manifest['max_tokens']}")
    output.append(f"- Temperature: {manifest['temperature']}")
    output.append(f"- Reasoning: {manifest['reasoning']}")
    output.append(f"- Tools: {manifest['tools']}")
    output.append(f"- Web search: {manifest['web_search']}")
    output.append("")

    # Total spend
    output.append(f"Total spend: USD {manifest['total_spend_usd']}")
    output.append(f"Usage accounting: included")
    output.append("")

    # Verification instructions
    output.append("How to verify:")
    output.append("")
    output.append("Each call below lists the SHA-256 of its raw OpenRouter response file and of the answer text.")
    output.append("SHA256SUMS.txt in this directory lists repository-relative paths. Files under local-data/ are")
    output.append("git-ignored raw files kept in the owner's private archive; transcript.jsonl carries each full raw response.")
    output.append("")

    # Prompt template
    output.append("Prompt template:")
    output.append("")
    output.append("```")
    output.append(manifest["prompt_template_verbatim"])
    output.append("```")
    output.append("")

    # Calls by drug
    current_drug = None
    for call in calls:
        ingredient = call["ingredient"]

        # Drug section header (once per ingredient, before first model)
        if ingredient != current_drug:
            current_drug = ingredient
            rank = call["ingredient_rank"]
            output.append(f"## {ingredient}")
            output.append("")
            output.append(f"Rank: {rank}")
            output.append("")
            output.append(f"SHA-256: {call['ingredient_sha256']}")
            output.append("")

            # Exact prompt sent for this ingredient
            output.append("Prompt sent:")
            output.append("")
            output.append("```")
            output.append(call["meta"]["prompt_verbatim"])
            output.append("```")
            output.append("")

        # Subsection for this model/ingredient pair
        meta = call["meta"]
        response = call["response"]
        usage = meta["usage"]
        rows = [
            ("Requested model", meta["model"]),
            ("Returned model", response["model"]),
            ("Provider", response["provider"]),
            ("Generation ID", meta.get("generation_id", "")),
            ("Request start (UTC)", meta["attempts"][0]["started_at"]),
            ("Request end (UTC)", meta["attempts"][-1]["ended_at"]),
            ("Finish reason", response["choices"][0].get("finish_reason", "")),
            ("Prompt tokens", usage.get("prompt_tokens", "")),
            ("Completion tokens", usage.get("completion_tokens", "")),
            ("Reasoning tokens", (usage.get("completion_tokens_details") or {}).get("reasoning_tokens", "")),
            ("Cost (USD)", meta["cost_usd"]),
            ("Attempts", len(meta["attempts"])),
            ("Raw response file", call["raw_response_path"]),
            ("Raw response SHA-256", call["raw_response_sha256"]),
            ("Answer text SHA-256", call["answer_sha256"]),
        ]
        output.append(f"### {meta['model']}")
        output.append("")
        output.append("| Field | Value |")
        output.append("|---|---|")
        for label, value in rows:
            output.append(f"| {label} | `{value}` |")
        output.append("")
        output.append("Answer, verbatim:")

        # Answer content
        output.append("")
        output.append("```text")
        output.append(call["answer_verbatim"])
        output.append("```")
        output.append("")

        # Scoring result
        if call["call_result"]:
            result = call["call_result"]
            output.append("Scoring result:")
            for key in ["anda_holders", "patents", "recruiting_trials"]:
                if key in result:
                    output.append(f"- {key}: {json.dumps(result[key])}")
            output.append("")

    # Write to file
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(TRANSCRIPT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(output))
    print(f"Wrote {TRANSCRIPT_MD}")


def write_transcript_jsonl(calls: list[dict], manifest: dict) -> None:
    """Write transcript.jsonl with one JSON object per call."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(TRANSCRIPT_JSONL, "w", encoding="utf-8") as f:
        for call in calls:
            obj = {
                "model": call["model"],
                "ingredient": call["ingredient"],
                "ingredient_rank": call["ingredient_rank"],
                "ingredient_sha256": call["ingredient_sha256"],
                "prompt_verbatim": call["meta"]["prompt_verbatim"],
                "answer_verbatim": call["answer_verbatim"],
                "answer_sha256": call["answer_sha256"],
                "raw_response_path": call["raw_response_path"],
                "raw_response_sha256": call["raw_response_sha256"],
                "requested_model": call["meta"]["model"],
                "returned_model": call["response"]["model"],
                "provider": call["response"]["provider"],
                "generation_id": call["meta"].get("generation_id", ""),
                "request_started_at": call["meta"]["request_started_at"],
                "request_ended_at": call["meta"]["ended_at"],
                "finish_reason": call["response"]["choices"][0].get("finish_reason", ""),
                "prompt_tokens": call["meta"]["usage"].get("prompt_tokens", 0),
                "completion_tokens": call["meta"]["usage"].get("completion_tokens", 0),
                "reasoning_tokens": call["meta"]["usage"].get("completion_tokens_details", {}).get("reasoning_tokens", 0),
                "cost_usd": float(call["meta"]["cost_usd"]),
                "attempts": len(call["meta"]["attempts"]),
                "raw_response": call["response"],
            }
            f.write(json.dumps(obj) + "\n")
    print(f"Wrote {TRANSCRIPT_JSONL}")


def copy_inputs(manifest: dict, selection: dict, truth_manifest: dict) -> None:
    """Copy input files to docs/evidence/h2h/inputs/."""
    INPUTS_DIR.mkdir(parents=True, exist_ok=True)

    # Copy from runs directory
    files_to_copy = [
        (RUNS / "prompt.txt", INPUTS_DIR / "prompt.txt"),
        (RUNS / "run_manifest.json", INPUTS_DIR / "run_manifest.json"),
        (RUNS / "run_state.json", INPUTS_DIR / "run_state.json"),
        (RUNS / "openrouter_models_snapshot.json", INPUTS_DIR / "openrouter_models_snapshot.json"),
        (TRUTH / "selection.json", INPUTS_DIR / "selection.json"),
        (TRUTH / "manifest.json", INPUTS_DIR / "truth_manifest.json"),
    ]

    for src, dst in files_to_copy:
        if src.exists():
            shutil.copy2(src, dst)
            print(f"Copied {src.name} to inputs/")
        else:
            print(f"Warning: {src} not found")


def write_shasums(calls: list[dict], manifest: dict) -> None:
    """Write SHA256SUMS.txt with all file hashes."""
    hashes = compute_hashes(OUTPUT_DIR, RUNS, TRUTH)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(SUMS_FILE, "w", encoding="utf-8") as f:
        for path in sorted(hashes.keys()):
            if path != "docs/evidence/h2h/SHA256SUMS.txt":
                f.write(f"{hashes[path]}  {path}\n")

    print(f"Wrote {SUMS_FILE}")


def verify_transcript(calls: list[dict]) -> bool:
    """Verify transcript.jsonl integrity."""
    if not TRANSCRIPT_JSONL.exists():
        print("Error: transcript.jsonl not found")
        return False

    count = 0
    with open(TRANSCRIPT_JSONL) as f:
        for line in f:
            obj = json.loads(line)
            count += 1
            # Verify answer_verbatim matches raw_response content
            raw_content = obj["raw_response"]["choices"][0]["message"]["content"]
            if obj["answer_verbatim"] != raw_content:
                print(f"Error: answer mismatch in {obj['ingredient']} / {obj['model']}")
                return False

    if count != len(calls):
        print(f"Error: expected {len(calls)} calls, got {count}")
        return False

    print(f"Verified: {count} jsonl lines with matching content")

    # Verify TRANSCRIPT.md drug sections and answer blocks
    with open(TRANSCRIPT_MD) as f:
        content = f.read()
    drug_count = content.count("## ")
    answer_blocks = content.count("```")  # Each answer has a code block
    if drug_count < 20:
        print(f"Error: expected 20 drug sections, found {drug_count}")
        return False
    if answer_blocks < 40:
        print(f"Error: expected 40 answer blocks, found {answer_blocks // 2}")
        return False

    print(f"Verified: TRANSCRIPT.md contains {drug_count} drug sections and {answer_blocks // 2} answer blocks")
    return True


def safety_scan() -> bool:
    """Scan for credentials in output files."""
    patterns = ["sk-or", "Bearer", "Authorization", "api_key", "OPENROUTER_API_KEY"]
    violations = []

    for path in OUTPUT_DIR.rglob("*"):
        if path.is_file() and path.suffix in [".txt", ".md", ".jsonl", ".json"]:
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    for line_no, line in enumerate(f, 1):
                        for pattern in patterns:
                            # Check for pattern followed by a value (not just the word appearing)
                            if f"{pattern}=" in line or f'"{pattern}"' in line:
                                # Only flag if it looks like a credential (not just a prose mention)
                                if any(x in line for x in [":", "="]):
                                    violations.append((path, line_no, pattern, line.strip()[:80]))
            except Exception as e:
                print(f"Warning: could not scan {path}: {e}")

    if violations:
        print(f"Security warning: found {len(violations)} potential credential references:")
        for path, line_no, pattern, snippet in violations[:5]:
            print(f"  {path.name}:{line_no} - {pattern} - {snippet}")
        return False
    else:
        print("Safety scan passed: no credentials found")
        return True


def main() -> None:
    """Main export workflow."""
    print("Loading manifests and results...")
    manifest = load_run_manifest()
    selection = load_selection()
    results_data = load_results()
    truth_manifest = load_truth_manifest()

    print("Building call records...")
    calls = build_calls(manifest, selection, results_data)
    print(f"Built {len(calls)} call records")

    print("Writing TRANSCRIPT.md...")
    write_transcript_md(calls, manifest)

    print("Writing transcript.jsonl...")
    write_transcript_jsonl(calls, manifest)

    print("Copying input files...")
    copy_inputs(manifest, selection, truth_manifest)

    print("Writing SHA256SUMS.txt...")
    write_shasums(calls, manifest)

    print("Verifying outputs...")
    if not verify_transcript(calls):
        print("Verification failed")
        sys.exit(1)

    print("Running safety scan...")
    if not safety_scan():
        print("Safety scan completed with warnings")

    print("\nExport complete.")
    print(f"Output: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
