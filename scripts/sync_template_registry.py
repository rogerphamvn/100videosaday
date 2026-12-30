#!/usr/bin/env python3
"""
Rule #22AI / #22AL — Single Source of Truth (SSOT) Video Template Registry Sync & Verifier
Keeps Repo (integrations/video-templates-v2.json) <-> C: Plugin <-> D: Hub 100% SHA256 identical.
Usage:
  python scripts/sync_template_registry.py --sync   # Copy SSOT to C: & D: + validate against Draft 2020-12 schema
  python scripts/sync_template_registry.py --check  # EXIT 1 on schema fail or SHA256 drift across 3 locations
"""
import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SSOT = ROOT / "integrations" / "video-templates-v2.json"
SCHEMA = ROOT / "contracts" / "video-template-blueprint.schema.json"
MIRRORS = [
    Path(r"C:\Users\admin\.gemini\config\plugins\video-motion-studio\skills\skillai-muse2-hyperreal-review\templates\video-templates-v2.json"),
    Path(r"D:\antigravity\app 26-skill\04-dept-marketing\video\skillai-muse2-hyperreal-review\templates\video-templates-v2.json"),
]


def sha12(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:12]


def validate_all(data: dict) -> list[str]:
    errs = []
    try:
        import jsonschema
        schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
        validator = jsonschema.Draft202012Validator(schema)
    except Exception as exc:
        return [f"schema_loader_failed: {exc}"]

    seen_ids = set()
    for tpl in data.get("templates", []):
        tid = tpl.get("id", "unknown")
        if tid in seen_ids:
            errs.append(f"duplicate_id: {tid}")
        seen_ids.add(tid)
        for e in validator.iter_errors(tpl):
            errs.append(f"[{tid}] {'.'.join(str(x) for x in e.absolute_path)}: {e.message}")
        # Rule #22AK-G3 check
        if tpl.get("pillar") in ("#1", "#4", "#6A", "#6B") and tid != "tpl_t3_live_demo_home_45s":
            if tpl.get("muse2Mode", {}).get("anchorStrategy") == "first_frame_2k_unified":
                errs.append(f"[{tid}] G3_VIOLATION: multi-char T2/T3 forbids first_frame_2k_unified")
    return errs


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sync", action="store_true", help="Validate SSOT and mirror to C: Plugin & D: Hub")
    ap.add_argument("--check", action="store_true", help="Verify schema + 100% SHA256 match (EXIT 1 on drift)")
    args = ap.parse_args()

    data = json.loads(SSOT.read_text(encoding="utf-8"))
    errs = validate_all(data)
    if errs:
        print("SSOT_SCHEMA_FAIL:", "\n  ".join(errs))
        return 1

    src_hash = sha12(SSOT)
    if args.sync:
        for dst in MIRRORS:
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(SSOT, dst)
        print(f"SSOT_SYNC_OK: {len(data['templates'])} templates | SHA256={src_hash} | mirrors={len(MIRRORS)} (EXIT 0)")
        return 0

    drift = []
    for dst in MIRRORS:
        if not dst.exists() or sha12(dst) != src_hash:
            drift.append(f"{dst} ({sha12(dst) if dst.exists() else 'MISSING'} != {src_hash})")
    if drift:
        print("SSOT_DRIFT_FAIL (EXIT 1):", "; ".join(drift))
        return 1
    print(f"SSOT_CHECK_PASS: {len(data['templates'])} templates | SHA256={src_hash} | 3/3 mirrors synced (EXIT 0)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
