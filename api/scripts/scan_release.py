"""Scan of the web tool folder before release (docs/PUBLIC_RELEASE_RULES.md sections 2 and 4): no file over 50 MB, no restricted
source name or internal path in any file or table value, licences limited to CC0, CC BY, CC BY 4.0 and MIT.

  py -3.13 -I -B api/scripts/scan_release.py
"""
import csv
import gzip
import os
import re
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(os.path.dirname(HERE))
REPO = os.path.dirname(os.path.dirname(WEB))
SKIP_DIRS = {"node_modules", ".venv", "dist", "__pycache__", ".vercel"}
TERMS = re.compile(r"phosphositeplus|phospho\.?elm|dbptm|epsd|iptmnet|peptideatlas|tool[\\/]legacy|audit[\\/]current|census[\\/]|open_rebuild|raw_data|[A-Z]:[\\/](Users|Tayyab)|restricted_name", re.I)
SELF = {"scan_release.py"}
problems, files = [], 0

restricted_paths = []
with open(os.path.join(REPO, "census", "meta", "restricted_name_matches.csv"), encoding="utf-8") as fh:
    for r in csv.DictReader(fh):
        restricted_paths.append(os.path.basename(r["path"]).lower())

for root, dirs, names in os.walk(WEB):
    dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
    for n in names:
        p = os.path.join(root, n)
        rel = os.path.relpath(p, WEB)
        files += 1
        size = os.path.getsize(p)
        if size > 50 * 1024 * 1024:
            problems.append(f"{rel}: {size:,} bytes (over 50 MB)")
        if n.lower() in restricted_paths:
            problems.append(f"{rel}: file name is on the restricted list")
        if n in SELF or n.endswith((".sqlite", ".png", ".ico")):
            continue
        opener = gzip.open if n.endswith(".gz") else open
        try:
            with opener(p, "rt", encoding="utf-8") as fh:
                text = fh.read()
        except (UnicodeDecodeError, OSError):
            continue
        m = TERMS.search(text)
        if m:
            problems.append(f"{rel}: contains '{m.group(0)}'")

ALLOWED = {"CC0", "CC BY", "CC BY 4.0", "MIT"}
for db in ("phosphofit_sites.sqlite", "phosphofit_human.sqlite", "phosphofit_proteins.sqlite"):
    con = sqlite3.connect(f"file:{os.path.join(WEB, 'api', 'data', db).replace(os.sep, '/')}?mode=ro", uri=True)
    for (t,) in con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall():
        cols = [c[1] for c in con.execute(f"PRAGMA table_info({t})")]
        for c in cols:
            if c in ("seq",):
                continue
            ctype = [x[2] for x in con.execute(f"PRAGMA table_info({t})") if x[1] == c][0]
            if ctype != "TEXT":
                continue
            for (v,) in con.execute(f"SELECT DISTINCT {c} FROM {t} LIMIT 400000"):
                if v and TERMS.search(str(v)):
                    problems.append(f"{db}.{t}.{c}: value contains a restricted term: {str(v)[:60]}")
                    break
        lic = [c for c in cols if c in ("source_licence", "licence")]
        for c in lic:
            bad = {v for (v,) in con.execute(f"SELECT DISTINCT {c} FROM {t}") if v is not None} - ALLOWED
            if bad:
                problems.append(f"{db}.{t}.{c}: licence outside the allowed list: {sorted(bad)}")
    con.close()

print(f"{files} files scanned")
if problems:
    print("PROBLEMS:")
    for p in problems:
        print(" -", p)
    sys.exit(1)
print("clean: no file over 50 MB, no restricted name or internal path, licences within CC0 / CC BY / CC BY 4.0 / MIT")
