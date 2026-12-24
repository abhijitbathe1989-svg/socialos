#!/usr/bin/env python3
"""Zero-dependency SocialOS repository guardrails.

This is a static safety gate, not a substitute for database integration tests,
browser E2E tests, provider contract tests, or a production security review.
"""
from __future__ import annotations

import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FAILURES: list[str] = []
CHECKS = 0


def check(condition: bool, message: str) -> None:
    global CHECKS
    CHECKS += 1
    if not condition:
        FAILURES.append(message)


def files_under(path: Path, suffixes: set[str]) -> list[Path]:
    if not path.exists():
        return []
    return sorted(p for p in path.rglob("*") if p.is_file() and p.suffix.lower() in suffixes)


def main() -> int:
    migrations = files_under(ROOT / "supabase" / "migrations", {".sql"})
    check(bool(migrations), "no Supabase SQL migrations found")
    versions: dict[str, list[Path]] = defaultdict(list)
    for migration in migrations:
        match = re.match(r"^(\d{14})_[a-z0-9_]+\.sql$", migration.name)
        check(match is not None, f"migration filename must start with a 14-digit version: {migration.name}")
        if match:
            versions[match.group(1)].append(migration)
    for version, same_version in versions.items():
        check(len(same_version) == 1, f"duplicate migration version {version}: " + ", ".join(p.name for p in same_version))

    web = ROOT / "web"
    browser_files = files_under(web, {".html", ".js", ".mjs", ".ts", ".json"})
    check(bool(browser_files), "no browser assets found")
    for path in browser_files:
        try:
            source = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            check(False, f"browser asset is not UTF-8: {path.relative_to(ROOT)}")
            continue
        relative = path.relative_to(ROOT)
        check("service_role" not in source.lower(), f"service-role reference found in browser asset: {relative}")
        check(re.search(r"\bsk_live_[A-Za-z0-9]+", source) is None, f"live Stripe secret-like value found in browser asset: {relative}")
        check(re.search(r"\bOPENAI_API_KEY\s*[:=]", source) is None, f"provider API key assignment found in browser asset: {relative}")

    functions = ROOT / "supabase" / "functions"
    function_dirs = [p for p in functions.iterdir() if p.is_dir()] if functions.exists() else []
    check(bool(function_dirs), "no Supabase Edge Functions found")
    for function_dir in function_dirs:
        check((function_dir / "index.ts").is_file(), f"Edge Function is missing index.ts: {function_dir.name}")

    workflows = files_under(ROOT / ".github" / "workflows", {".yml", ".yaml"})
    check(bool(workflows), "GitHub Actions workflow files are missing")
    for workflow in workflows:
        text = workflow.read_text(encoding="utf-8")
        check("permissions:" in text, f"workflow must declare explicit token permissions: {workflow.relative_to(ROOT)}")

    if FAILURES:
        print(f"SocialOS Python quality audit: {len(FAILURES)} failure(s) across {CHECKS} checks", file=sys.stderr)
        for failure in FAILURES:
            print(f"FAIL: {failure}", file=sys.stderr)
        return 1

    print(
        "SocialOS Python quality audit passed: "
        f"{len(migrations)} migrations, {len(browser_files)} browser assets, "
        f"{len(function_dirs)} Edge Functions, {len(workflows)} workflows; "
        f"{CHECKS} guardrails checked."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
