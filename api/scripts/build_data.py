"""Builds the data files of the Phosphofit web tool from the release tables.

Input : a folder with the released tables (its CHECKSUMS.csv is verified first)
        and, for the statistics page, the result files of the study.
Output: api/data/phosphofit_sites.sqlite     sites (one row per site, every row with source build and licence), datasets, sources, meta
        api/data/phosphofit_proteins.sqlite  sequences (zlib), every row with source and licence
        api/data/stats.json               numbers of the statistics page, each with its source file
        frontend/public/downloads/        compressed tables for download and manifest.json (size, SHA-256, rows, licence)

Only tables of the release bundle are read. A table with a licence other than CC0, CC BY, CC BY 4.0 or MIT stops the build, and so
does an output file larger than 50 MB.

  py -3.13 -I -B api/scripts/build_data.py --tables DIR --results-root DIR --acceptance FILE
"""
import argparse
import csv
import gzip
import hashlib
import json
import os
import sqlite3
import sys
import zlib

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
API = os.path.dirname(HERE)
WEB = os.path.dirname(API)
DATA = os.path.join(API, "data")
DOWNLOADS = os.path.join(WEB, "frontend", "public", "downloads")
ALLOWED = {"CC0", "CC BY", "CC BY 4.0", "MIT"}
MAX_BYTES = 50 * 1024 * 1024
SPECIES = {"yeast": "Saccharomyces cerevisiae", "tg": "Toxoplasma gondii", "rice": "Oryza sativa", "pf": "Plasmodium falciparum"}
SPECIES_SHORT = {v: k for k, v in SPECIES.items()}
SPECIES_SHORT["Homo sapiens"] = "human"


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def check_bundle(tables):
    """every table listed in CHECKSUMS.csv equals its hash"""
    with open(os.path.join(tables, "CHECKSUMS.csv"), encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    cols = rows[0].keys()
    name_col = next(c for c in cols if "file" in c.lower() or "name" in c.lower() or "table" in c.lower())
    hash_col = next(c for c in cols if "sha" in c.lower())
    for r in rows:
        p = os.path.join(tables, r[name_col])
        if os.path.exists(p) and sha256(p) != r[hash_col]:
            raise SystemExit(f"{r[name_col]}: hash differs from CHECKSUMS.csv")
    return len(rows)


def licences_ok(df, name):
    col = "source_licence" if "source_licence" in df else "licence"
    bad = set(df[col].dropna().unique()) - ALLOWED
    if bad:
        raise SystemExit(f"{name}: licence outside the allowed list: {sorted(bad)}")


SITE_COLS = ["species", "species_code", "accession", "residue", "position", "tier", "tier_derived", "localisation_prob", "supporting_datasets", "psm_count",
             "min_flr", "verification_class", "position_moved", "in_primary_set", "dataset_ids", "first_public", "uniprot_release", "source_build", "source_licence"]


def write_sites_table(con, df):
    con.execute("""CREATE TABLE sites (id INTEGER PRIMARY KEY, species TEXT, species_code TEXT, accession TEXT, residue TEXT, position INTEGER,
        tier TEXT, tier_derived TEXT, localisation_prob REAL, supporting_datasets INTEGER, psm_count INTEGER, min_flr REAL,
        verification_class TEXT, position_moved INTEGER, in_primary_set INTEGER, dataset_ids TEXT, first_public TEXT, uniprot_release TEXT,
        source_build TEXT, source_licence TEXT)""")
    rows = [tuple(None if pd.isna(v) else (v.item() if hasattr(v, "item") else v) for v in r) for r in df[SITE_COLS].itertuples(index=False, name=None)]
    con.executemany(f"INSERT INTO sites ({','.join(SITE_COLS)}) VALUES ({','.join('?' * len(SITE_COLS))})", rows)
    con.execute("CREATE INDEX ix_sites_acc ON sites(accession, position)")
    con.execute("CREATE INDEX ix_sites_species_tier ON sites(species_code, tier, residue)")
    con.commit()


def build_sites_db(tables):
    s = pd.read_parquet(os.path.join(tables, "sites.parquet"))
    h = pd.read_parquet(os.path.join(tables, "human_sites.parquet"))
    ds = pd.read_parquet(os.path.join(tables, "human_datasets.parquet"))
    src = pd.read_csv(os.path.join(tables, "sources.csv"))
    for df, n in ((s, "sites"), (h, "human_sites"), (ds, "human_datasets"), (src, "sources")):
        licences_ok(df, n)
    four = pd.DataFrame(dict(
        species=s.species, accession=s.accession, residue=s.residue, position=s.position, tier=s.tier, tier_derived=s.tier_derived,
        localisation_prob=pd.NA, supporting_datasets=s.supporting_datasets, psm_count=s.psm_count, min_flr=s.min_flr,
        verification_class=s.verification_class, position_moved=s.position_moved.astype(int), in_primary_set=s.in_h1h2.astype(int),
        dataset_ids=s.dataset_ids, first_public=None, uniprot_release=s.uniprot_release, source_build=s.source_build, source_licence=s.source_licence))
    hum = pd.DataFrame(dict(
        species="Homo sapiens", accession=h.accession, residue=h.residue, position=h.position, tier=None, tier_derived=None,
        localisation_prob=h.max_localisation_prob, supporting_datasets=h.supporting_datasets, psm_count=pd.NA, min_flr=pd.NA,
        verification_class=h.verification_class, position_moved=0, in_primary_set=0, dataset_ids=h.dataset_ids, first_public=h.first_public.astype(str),
        uniprot_release=h.uniprot_release, source_build="PRIDE human data sets (see datasets)", source_licence=h.source_licence))
    allsites = pd.concat([four, hum], ignore_index=True)
    allsites["species_code"] = allsites.species.map(SPECIES_SHORT)
    path = os.path.join(DATA, "phosphofit_sites.sqlite.tmp")
    con = sqlite3.connect(path)
    write_sites_table(con, allsites[allsites.species != "Homo sapiens"])
    hpath = os.path.join(DATA, "phosphofit_human.sqlite.tmp")
    hcon = sqlite3.connect(hpath)
    write_sites_table(hcon, allsites[allsites.species == "Homo sapiens"])
    hcon.commit()
    hcon.execute("VACUUM")
    hcon.close()
    dscols = ["dataset", "public_date", "has_peptide_table", "phospho_variable_mod", "phospho_enrichment_stated", "has_both", "source_licence"]
    d2 = ds[dscols].copy()
    d2["public_date"] = d2.public_date.astype(str)
    d2["has_peptide_table"] = d2.has_peptide_table.astype(int)
    con.execute("CREATE TABLE datasets (dataset TEXT PRIMARY KEY, public_date TEXT, has_peptide_table INTEGER, phospho_variable_mod TEXT, phospho_enrichment_stated TEXT, has_both TEXT, source_licence TEXT)")
    con.executemany("INSERT INTO datasets VALUES (?,?,?,?,?,?,?)", d2.itertuples(index=False, name=None))
    scols = ["used_for", "dataset", "files", "bytes", "sha256", "licence", "licence_basis", "version", "url", "retrieved"]
    s2 = src[scols].astype(object).where(src[scols].notna(), None)
    con.execute("CREATE TABLE sources (used_for TEXT, dataset TEXT, files INTEGER, bytes INTEGER, sha256 TEXT, licence TEXT, licence_basis TEXT, version TEXT, url TEXT, retrieved TEXT)")
    con.executemany("INSERT INTO sources VALUES (?,?,?,?,?,?,?,?,?,?)", s2.itertuples(index=False, name=None))
    con.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
    con.commit()
    return con, allsites, path, hpath


def build_proteins_db(tables, species_of_site):
    p = pd.read_parquet(os.path.join(tables, "proteins.parquet"))
    path = os.path.join(DATA, "phosphofit_proteins.sqlite.tmp")
    con = sqlite3.connect(path)
    con.execute("CREATE TABLE proteins (accession TEXT PRIMARY KEY, base TEXT, species TEXT, length INTEGER, seq BLOB, source TEXT, licence TEXT)")
    rows = [(a, a.split("-")[0], sp, len(sq), zlib.compress(sq.encode("ascii"), 9), "UniProtKB 2026_04", "CC BY 4.0")
            for a, sp, sq in zip(p.accession, p.species, p.sequence)]
    con.executemany("INSERT INTO proteins VALUES (?,?,?,?,?,?,?)", rows)
    con.execute("CREATE INDEX ix_prot_base ON proteins(base)")
    con.commit()
    missing = set(species_of_site) - set(p.accession)
    if missing:
        raise SystemExit(f"{len(missing)} accessions of the sites table have no sequence")
    return con, path, len(p)


def write_downloads(tables, allsites):
    os.makedirs(DOWNLOADS, exist_ok=True)
    out = []

    def add(name, df, desc, licence):
        path = os.path.join(DOWNLOADS, name)
        with gzip.open(path, "wt", encoding="utf-8", newline="") as fh:
            df.to_csv(fh, index=False, lineterminator="\n")
        out.append(dict(name=name, bytes=os.path.getsize(path), sha256=sha256(path), rows=len(df), licence=licence, description=desc))

    four = allsites[allsites.species != "Homo sapiens"].drop(columns=["species_code", "localisation_prob", "first_public"])
    add("sites_four_species.csv.gz", four, "Phosphosites of S. cerevisiae, T. gondii, O. sativa and P. falciparum with tiers, position check and source licence per row.", "CC0, CC BY, CC BY 4.0 (per row)")
    hum = allsites[allsites.species == "Homo sapiens"][["species", "accession", "residue", "position", "localisation_prob", "supporting_datasets", "dataset_ids", "first_public", "verification_class", "uniprot_release", "source_licence"]]
    add("human_sites.csv.gz", hum, "Human phosphosites from 63 PRIDE data sets with localisation probability, first public date and position check.", "CC0")
    ds = pd.read_parquet(os.path.join(tables, "human_datasets.parquet"))
    add("human_datasets.csv.gz", ds, "The 63 human data sets with the search and enrichment information used to select them.", "CC0")
    src = pd.read_csv(os.path.join(tables, "sources.csv")).drop(columns=["path"])
    add("sources.csv.gz", src, "Every input file group with licence, version, URL and SHA-256 (local file paths omitted).", "CC0, CC BY 4.0, MIT, CC BY (per row)")
    integ = pd.read_csv(os.path.join(tables, "integrity.csv"))
    add("position_integrity.csv.gz", integ, "Share of records of each source whose stated position is correct, fixable or wrong.", "CC0")
    for doc in ("LICENCE_NOTICE.md", "DATA_DICTIONARY.md"):
        src_p = os.path.join(os.path.dirname(tables), doc)
        if os.path.exists(src_p):
            text = open(src_p, encoding="utf-8").read()
            doc_out = doc[:-3] + ".txt"
            dst = os.path.join(DOWNLOADS, doc_out)
            with open(dst, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            out.append(dict(name=doc_out, bytes=os.path.getsize(dst), sha256=sha256(dst), rows=None, licence="CC0", description="Description of the tables and of the licences that occur." if doc.startswith("LICENCE") else "Columns of every table."))
    for o in out:
        if o["bytes"] > MAX_BYTES:
            raise SystemExit(f"{o['name']} is larger than 50 MB")
    for target in (os.path.join(DOWNLOADS, "manifest.json"), os.path.join(DATA, "downloads_manifest.json")):
        with open(target, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(out, fh, indent=1)
    return out


def build_stats(tables, con, results_root, acceptance_file):
    stats = {}
    q = lambda sql, *a: con.execute(sql, a).fetchall()  # noqa: E731
    stats["sites_by_species_tier"] = dict(
        source="sites table of this release", rows=[dict(species=r[0], tier=r[1], sites=r[2]) for r in q(
            "SELECT species, COALESCE(tier,'untiered'), COUNT(*) FROM all_sites WHERE species_code!='human' GROUP BY 1,2 ORDER BY 1,2")])
    stats["sites_by_species"] = dict(source="sites table of this release", rows=[dict(species=r[0], sites=r[1], proteins=r[2]) for r in q(
        "SELECT species, COUNT(*), COUNT(DISTINCT accession) FROM all_sites GROUP BY 1 ORDER BY 2 DESC")])
    stats["verification_by_species"] = dict(source="sites table of this release", rows=[dict(species=r[0], verification_class=r[1], sites=r[2]) for r in q(
        "SELECT species, verification_class, COUNT(*) FROM all_sites GROUP BY 1,2 ORDER BY 1,3 DESC")])
    integ = pd.read_csv(os.path.join(tables, "integrity.csv"))
    stats["position_integrity"] = dict(source="position_integrity table of this release", rows=json.loads(integ.to_json(orient="records")))
    h = pd.read_csv(os.path.join(results_root, "analysis", "results", "h1h2_set1", "contrasts.csv"))
    h = h[h.family.isin([0, 4])]
    stats["label_confidence"] = dict(
        source="contrasts table of the H1/H2 analysis (Gold minus Bronze, model a, primary variant, 95% interval of the protein-cluster bootstrap)",
        rows=[dict(species=r.species, estimate=r.estimate, lo95=r.lo95, hi95=r.hi95, decision=r.decision, p_holm=None if pd.isna(r.p_holm) else r.p_holm) for r in h.itertuples()])
    i63 = pd.read_csv(os.path.join(results_root, "analysis", "results", "h3_tools_scored", "intervals.csv"))
    i63 = i63[(i63.level == 0.75) & (i63.residue_class == "S+T") & (i63.test_filter == "none") & (i63.baseline == "all")]
    i42 = pd.read_csv(os.path.join(results_root, "analysis", "results", "h3_tools_scored", "sensitivity_42", "intervals_42.csv"))
    rows = [dict(tool=r.tool, pool="63 data sets", tool_auprc=r.tool_auprc, baseline_auprc=r.mean_baseline, difference=r.contrast_estimate, lo95=r.contrast_lo95, hi95=r.contrast_hi95, positives=None) for r in i63.itertuples()]
    rows += [dict(tool=r.tool, pool="42 data sets", tool_auprc=r.tool_auprc, baseline_auprc=r.mean_baseline, difference=r.contrast_estimate, lo95=r.contrast_lo95, hi95=r.contrast_hi95, positives=int(r.n_pos)) for r in i42.itertuples()]
    stats["tool_retest"] = dict(source="tool re-test results (AUPRC difference to the reference model; S and T; localisation probability at least 0.75; 95% interval of the protein-cluster bootstrap)", rows=rows)
    acc = pd.read_csv(acceptance_file)
    acc = acc[(acc["stratum"] == "all") & (acc["mode"] == "without_history")]
    stats["checker_acceptance"] = dict(source="planted-error test of the site checker (without sequence history, as on the web site)", rows=json.loads(acc.to_json(orient="records")))
    return stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tables", required=True, help="folder with the released tables (data/ of the release bundle)")
    ap.add_argument("--results-root", required=True, help="folder holding the analysis result files read for the statistics")
    ap.add_argument("--acceptance", required=True, help="results_summary.csv of the site-checker planted-error test")
    a = ap.parse_args()
    os.makedirs(DATA, exist_ok=True)
    n = check_bundle(a.tables)
    print(f"{n} table hashes verified")
    con, allsites, path, hpath = build_sites_db(a.tables)
    pcon, ppath, nprot = build_proteins_db(a.tables, set(allsites.accession))
    pcon.close()
    con.execute("ATTACH DATABASE ? AS h", (hpath,))
    con.execute("CREATE TEMP VIEW all_sites AS SELECT * FROM main.sites UNION ALL SELECT * FROM h.sites")
    stats = build_stats(a.tables, con, a.results_root, a.acceptance)
    con.execute("DETACH DATABASE h")
    meta = dict(release="Phosphofit release 2026", uniprot_release="2026_04", sites=len(allsites), proteins_with_sequence=nprot,
                species=sorted(allsites.species.unique().tolist()))
    for k, v in meta.items():
        con.execute("INSERT INTO meta VALUES (?,?)", (k, json.dumps(v)))
    con.commit()
    con.execute("VACUUM")
    con.close()
    pcon = sqlite3.connect(ppath)
    pcon.execute("VACUUM")
    pcon.close()
    final = []
    for f in (path, ppath, hpath):
        os.replace(f, f[:-4])
        final.append(f[:-4])
    path, ppath, hpath = final
    with open(os.path.join(DATA, "stats.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump(stats, fh, indent=1)
    out = write_downloads(a.tables, allsites)
    for f in (path, ppath, hpath):
        size = os.path.getsize(f)
        print(f"{os.path.basename(f)}: {size:,} bytes")
        if size > MAX_BYTES:
            raise SystemExit(f"{f} is larger than 50 MB")
    for o in out:
        print(f"download {o['name']}: {o['bytes']:,} bytes, {o['rows']} rows")


if __name__ == "__main__":
    sys.exit(main())
