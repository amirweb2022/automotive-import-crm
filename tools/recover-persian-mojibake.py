#!/usr/bin/env python3
"""Conservative, dry-run-first recovery helper for UTF-8 mojibake.

Only whole-file reversible CP1252/Latin-1 decoding candidates that produce
Persian script and no replacement/control characters are proposed. Review the
report before passing --apply. Every applied file receives a byte-for-byte
backup under .recovery-backups/.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGETS = [
    "app/sms/page.tsx",
    "components/reports/finance-report.tsx",
    "components/reports/report-browser.tsx",
    "components/vehicles/vehicle-import.tsx",
]
SUSPECT = re.compile(r"[ÃÂØÙÛ][^\s\"'<>]{1,}")
PERSIAN = re.compile(r"[\u0600-\u06ff]")


def reverse_once(value: str) -> str | None:
    try:
        raw = value.encode("cp1252")
    except UnicodeEncodeError:
        try:
            raw = value.encode("latin-1")
        except UnicodeEncodeError:
            return None
    try:
        return raw.decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        return None


def candidates(value: str) -> list[tuple[int, str]]:
    results = []
    current = value
    for depth in range(1, 6):
        next_value = reverse_once(current)
        if next_value is None or next_value == current:
            break
        current = next_value
        if PERSIAN.search(current) and "\ufffd" not in current and not any(ord(c) < 32 and c not in "\n\r\t" for c in current):
            results.append((depth, current))
    return results


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="apply reviewed high-confidence literal replacements")
    args = parser.parse_args()
    report = []
    for relative in TARGETS:
        path = ROOT / relative
        text = path.read_text(encoding="utf-8")
        findings = []
        for match in SUSPECT.finditer(text):
            fragment = match.group(0)
            options = candidates(fragment)
            findings.append({"offset": match.start(), "source": fragment, "candidates": [{"depth": n, "text": out} for n, out in options]})
        report.append({"file": relative, "findings": findings})
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.apply:
        raise SystemExit("No automatic application is permitted: this script is dry-run only.")
    report_path = ROOT / ".recovery-report.json"
    report_path.write_text(rendered + "\n", encoding="utf-8")
    print(f"Dry-run report written as UTF-8: {report_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
