"""Phosphofit web API: search, browse, site lookup, position checker, statistics and download list.

All data are read-only (see scripts/build_data.py). Every site row carries its source build and licence.
"""
import os
import re
import zlib
from collections import Counter
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import db
from .checker import check_sites

MAX_CHECK = 2000
SPECIES = {"yeast", "tg", "rice", "pf", "human"}
TIERS = {"Gold", "Silver", "Bronze", "untiered"}
RESIDUES = {"S", "T", "Y"}
ACC_RE = re.compile(r"^[A-Za-z0-9]{6,10}(-\d+)?$")
SITE_RE = re.compile(r"^([STYstY])\s*(\d{1,5})$")

app = FastAPI(title="Phosphofit API", version="1.0", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)
_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "https://phosphofit.habdsk.org").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["GET", "POST"], allow_headers=["*"], max_age=3600)


def _check_choice(value, allowed, name):
    if value is not None and value not in allowed:
        raise HTTPException(400, f"{name} must be one of {sorted(allowed)}")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/meta")
def meta():
    return db.meta()


@app.get("/api/stats")
def stats():
    return db.read_json("stats.json")


@app.get("/api/downloads")
def downloads():
    return db.read_json("downloads_manifest.json")


def _site_filters(species, tier, residue, verification, accession=None):
    where, params = [], []
    if species:
        where.append("species_code = ?")
        params.append(species)
    if tier:
        if tier == "untiered":
            where.append("tier IS NULL AND species_code != 'human'")
        else:
            where.append("tier = ?")
            params.append(tier)
    if residue:
        where.append("residue = ?")
        params.append(residue)
    if verification:
        where.append("verification_class = ?")
        params.append(verification)
    if accession:
        where.append("accession = ?")
        params.append(accession)
    return (" WHERE " + " AND ".join(where)) if where else "", params


@app.get("/api/search")
def search(q: str = Query(..., min_length=2, max_length=60), species: Optional[str] = None, limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0)):
    """Protein search by UniProt accession (prefix) and optionally a site: 'P12345', 'P12345 S123', 'P12345:S123', 'S123'-style
    site filter is applied to the accession matches."""
    _check_choice(species, SPECIES, "species")
    text = q.strip().replace(":", " ").replace(",", " ")
    parts = text.split()
    site = None
    acc = parts[0]
    if len(parts) >= 2:
        m = SITE_RE.match("".join(parts[1:]))
        if not m:
            raise HTTPException(400, "after the accession give a site such as S123")
        site = (m.group(1).upper(), int(m.group(2)))
    if not re.match(r"^[A-Za-z0-9\-]{2,20}$", acc):
        raise HTTPException(400, "the query must start with a UniProt accession or an accession prefix")
    acc = acc.upper()
    where = "WHERE accession LIKE ?"
    params = [acc + "%"]
    if species:
        where += " AND species_code = ?"
        params.append(species)
    if site:
        where += " AND residue = ? AND position = ?"
        params += [site[0], site[1]]
    total = db.query(f"SELECT COUNT(DISTINCT accession) AS n FROM all_sites {where}", params)[0]["n"]
    rows = db.query(f"SELECT accession, species, COUNT(*) AS sites, MIN(position) AS first_position FROM all_sites {where} GROUP BY accession, species ORDER BY accession LIMIT ? OFFSET ?", params + [limit, offset])
    for r in rows:
        info = db.protein_info(r["accession"])
        r["length"] = info["length"] if info else None
    return {"query": q, "total": total, "results": rows}


@app.get("/api/search/peptide")
def search_peptide(seq: str = Query(..., min_length=6, max_length=60), species: Optional[str] = None, limit: int = Query(25, ge=1, le=100)):
    """Proteins whose sequence contains the peptide (I and L are treated as equal), with the phosphosites that fall inside it."""
    _check_choice(species, SPECIES, "species")
    pep = re.sub(r"[^A-Za-z]", "", seq).upper()
    if len(pep) < 6:
        raise HTTPException(400, "the peptide needs at least 6 letters")
    sp_name = None
    if species:
        sp_name = {r["species_code"]: r["species"] for r in db.meta()["species_counts"]}.get(species)
    key = pep.replace("I", "L")
    hits = []
    sql = "SELECT accession, species, length, seq FROM proteins" + (" WHERE species = ?" if sp_name else "")
    with db._lock:
        cur = db.proteins_conn().execute(sql, (sp_name,) if sp_name else ())
        for acc, sp, length, blob in cur:
            s = zlib.decompress(blob).decode("ascii")
            i = s.replace("I", "L").find(key)
            if i >= 0:
                hits.append(dict(accession=acc, species=sp, length=length, start=i + 1, end=i + len(pep)))
                if len(hits) >= limit:
                    break
    for h in hits:
        h["sites"] = db.query("SELECT residue, position, tier, localisation_prob FROM all_sites WHERE accession = ? AND position BETWEEN ? AND ? ORDER BY position", (h["accession"], h["start"], h["end"]))
    return {"peptide": pep, "results": hits, "limit_reached": len(hits) >= limit}


@app.get("/api/browse/summary")
def browse_summary():
    rows = db.query("SELECT species, species_code, COALESCE(tier,'untiered') AS tier, residue, COUNT(*) AS sites FROM all_sites GROUP BY 1,2,3,4 ORDER BY 1,3,4")
    return {"rows": rows}


@app.get("/api/browse/sites")
def browse_sites(species: Optional[str] = None, tier: Optional[str] = None, residue: Optional[str] = None, verification: Optional[str] = None,
                 page: int = Query(1, ge=1, le=100000), page_size: int = Query(50, ge=1, le=100)):
    _check_choice(species, SPECIES, "species")
    _check_choice(tier, TIERS, "tier")
    _check_choice(residue, RESIDUES, "residue")
    if verification is not None and not re.match(r"^[a-z_]{3,40}$", verification):
        raise HTTPException(400, "invalid verification class")
    where, params = _site_filters(species, tier, residue, verification)
    total = db.query(f"SELECT COUNT(*) AS n FROM all_sites{where}", params)[0]["n"]
    rows = db.query(
        "SELECT species, accession, residue, position, tier, localisation_prob, supporting_datasets, psm_count, verification_class, source_licence "
        f"FROM all_sites{where} ORDER BY species_code, accession, position LIMIT ? OFFSET ?", params + [page_size, (page - 1) * page_size])
    return {"total": total, "page": page, "page_size": page_size, "rows": rows}


@app.get("/api/protein/{accession}")
def protein(accession: str):
    if not ACC_RE.match(accession):
        raise HTTPException(400, "not a UniProt accession")
    acc = accession.upper()
    info = db.protein_info(acc)
    if not info:
        raise HTTPException(404, "accession not in this release")
    sites = db.query(
        "SELECT species, residue, position, tier, tier_derived, localisation_prob, supporting_datasets, psm_count, min_flr, verification_class, position_moved, "
        "dataset_ids, first_public, uniprot_release, source_build, source_licence FROM all_sites WHERE accession = ? ORDER BY position", (acc,))
    return dict(info, sequence=db.sequence(acc), sites=sites, isoforms=[a for a in db.isoforms_of(info["base"]) if a != acc])


@app.get("/api/site/{accession}/{position}")
def site(accession: str, position: int):
    if not ACC_RE.match(accession) or position < 1:
        raise HTTPException(400, "invalid accession or position")
    acc = accession.upper()
    seq = db.sequence(acc)
    if seq is None:
        raise HTTPException(404, "accession not in this release")
    if position > len(seq):
        raise HTTPException(404, "position beyond the end of the sequence")
    rows = db.query("SELECT * FROM all_sites WHERE accession = ? AND position = ?", (acc, position))
    for r in rows:
        r.pop("id", None)
    lo = max(1, position - 7)
    return dict(accession=acc, position=position, residue_in_sequence=seq[position - 1], window=seq[lo - 1:position + 7], window_start=lo, records=rows)


class Record(BaseModel):
    accession: str = Field(..., max_length=30)
    residue: str = Field(..., max_length=2)
    position: int
    peptide: Optional[str] = Field(None, max_length=200)
    peptide_site: Optional[int] = None
    source: Optional[str] = Field(None, max_length=60)


class CheckRequest(BaseModel):
    records: list[Record]


@app.post("/api/check")
def check(req: CheckRequest):
    if not req.records:
        raise HTTPException(400, "no records")
    if len(req.records) > MAX_CHECK:
        raise HTTPException(413, f"at most {MAX_CHECK} records per request")
    recs = [r.model_dump() for r in req.records]
    results = check_sites(db.SqliteReference(), recs)
    tally = Counter(r["verdict"] for r in results)
    classes = Counter(r["class"] for r in results)
    return {"n": len(results), "verdicts": dict(tally), "classes": dict(classes), "results": results,
            "note": "No sequence history is used on the web; records that match an earlier sequence version are reported as another class (see How To Use)."}


# Example list of the Site Checker. Real accessions and sites of the release; the peptides are the 13-residue stretches of the stored
# UniProt sequence around the site (the site in lower case). Two records are copies of real sites with a planted shift of the stated
# position, one has a planted wrong residue letter, one has a planted position beyond the end of the protein, and one states the
# canonical accession for a site of isoform O13563-2. The outcome of every record is fixed by the checker rules and tested.
CHECK_EXAMPLE = [
    dict(accession="P38116", residue="S", position=136, peptide="DQPGALsASEVSK"),
    dict(accession="P38116", residue="S", position=140, peptide="DQPGALsASEVSK"),
    dict(accession="D6VTK4", residue="S", position=310),
    dict(accession="D6VTK4", residue="S", position=313, peptide="KTNTITsDFTTST"),
    dict(accession="A5Z2X5", residue="S", position=61),
    dict(accession="A5Z2X5", residue="S", position=62),
    dict(accession="A5Z2X5", residue="T", position=61),
    dict(accession="O13563", residue="S", position=104),
    dict(accession="D6VTK4", residue="S", position=710),
]


@app.get("/api/check/example")
def check_example():
    """the example list of the Site Checker (9 records covering correct, shifted, wrong residue, isoform and out-of-range sites)"""
    return {"records": CHECK_EXAMPLE}
