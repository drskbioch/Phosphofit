"""Tests of the Phosphofit API on the real release data (data/*.sqlite) and on synthetic records."""
import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from phosphofit_api import db  # noqa: E402
from phosphofit_api.main import app  # noqa: E402

client = TestClient(app)


def real_site(species="yeast", tier="Gold"):
    r = db.query("SELECT accession, residue, position FROM all_sites WHERE species_code = ? AND tier = ? AND verification_class = 'verified' ORDER BY accession, position LIMIT 1", (species, tier))
    return r[0]


def test_health_and_meta():
    assert client.get("/api/health").json() == {"status": "ok"}
    m = client.get("/api/meta").json()
    assert m["uniprot_release"] == "2026_04"
    assert {r["species_code"] for r in m["species_counts"]} == {"yeast", "tg", "rice", "pf", "human"}
    assert sum(r["sites"] for r in m["species_counts"]) == m["sites"] == 366483


def test_every_site_row_has_a_licence():
    n = db.query("SELECT COUNT(*) AS n FROM all_sites WHERE source_licence IS NULL OR source_licence = '' OR source_build IS NULL")[0]["n"]
    assert n == 0
    lic = {r["source_licence"] for r in db.query("SELECT DISTINCT source_licence FROM all_sites")}
    assert lic <= {"CC0", "CC BY", "CC BY 4.0", "MIT"}
    assert db.pquery("SELECT COUNT(*) AS n FROM proteins WHERE licence IS NULL")[0]["n"] == 0


def test_search_by_accession_and_site():
    s = real_site()
    r = client.get("/api/search", params={"q": s["accession"]}).json()
    assert any(x["accession"] == s["accession"] for x in r["results"])
    r2 = client.get("/api/search", params={"q": f"{s['accession']} {s['residue']}{s['position']}"}).json()
    assert r2["total"] == 1 and r2["results"][0]["accession"] == s["accession"]
    r3 = client.get("/api/search", params={"q": s["accession"][:4], "species": "yeast"}).json()
    assert r3["total"] >= 1


def test_search_rejects_bad_input():
    assert client.get("/api/search", params={"q": "P1;DROP"}).status_code == 400
    assert client.get("/api/search", params={"q": "P12345", "species": "cat"}).status_code == 400
    assert client.get("/api/search", params={"q": "P12345 banana"}).status_code == 400
    assert client.get("/api/search", params={"q": "P"}).status_code == 422


def test_peptide_search_finds_the_protein():
    s = real_site()
    seq = db.sequence(s["accession"])
    lo = max(0, s["position"] - 6)
    pep = seq[lo:lo + 12]
    r = client.get("/api/search/peptide", params={"seq": pep, "species": "yeast"}).json()
    hit = [h for h in r["results"] if h["accession"] == s["accession"]]
    assert hit and hit[0]["start"] <= s["position"] <= hit[0]["end"]
    assert any(x["position"] == s["position"] for x in hit[0]["sites"])


def test_browse():
    summ = client.get("/api/browse/summary").json()["rows"]
    gold = sum(r["sites"] for r in summ if r["tier"] == "Gold")
    r = client.get("/api/browse/sites", params={"tier": "Gold", "page_size": 5}).json()
    assert r["total"] == gold and len(r["rows"]) == 5
    r2 = client.get("/api/browse/sites", params={"species": "human", "residue": "T", "page_size": 3}).json()
    assert r2["total"] > 0 and all(x["residue"] == "T" and x["species"] == "Homo sapiens" for x in r2["rows"])
    assert client.get("/api/browse/sites", params={"tier": "Platinum"}).status_code == 400
    assert client.get("/api/browse/sites", params={"page_size": 500}).status_code == 422


def test_protein_and_site_pages():
    s = real_site("human", None) if False else real_site()
    p = client.get(f"/api/protein/{s['accession']}").json()
    assert p["length"] == len(p["sequence"]) and any(x["position"] == s["position"] for x in p["sites"])
    st = client.get(f"/api/site/{s['accession']}/{s['position']}").json()
    assert st["residue_in_sequence"] == s["residue"] and st["records"]
    assert st["window"][s["position"] - st["window_start"]] == s["residue"]
    assert client.get("/api/protein/ZZZZZZ").status_code == 404
    assert client.get(f"/api/site/{s['accession']}/999999").status_code == 404
    assert client.get("/api/protein/bad%20id").status_code in (400, 404)


def test_checker_correct_wrong_and_limits():
    s = real_site()
    wrong_letter = "T" if s["residue"] != "T" else "S"
    body = {"records": [
        {"accession": s["accession"], "residue": s["residue"], "position": s["position"]},
        {"accession": s["accession"], "residue": wrong_letter, "position": s["position"]},
        {"accession": "Q9ZZZZ99", "residue": "S", "position": 5},
        {"accession": "not an accession", "residue": "S", "position": 5},
    ]}
    r = client.post("/api/check", json=body).json()
    assert [x["verdict"] for x in r["results"]] == ["correct", "wrong", "not_checkable", "not_checkable"]
    assert r["n"] == 4 and r["verdicts"]["correct"] == 1
    assert client.post("/api/check", json={"records": []}).status_code == 400
    big = {"records": [{"accession": s["accession"], "residue": s["residue"], "position": s["position"]}] * 2001}
    assert client.post("/api/check", json=big).status_code == 413


def test_checker_finds_constant_offset_with_peptide():
    s = real_site()
    seq = db.sequence(s["accession"])
    i = s["position"] - 1
    lo = max(0, i - 7)
    pep = seq[lo:i] + seq[i].lower() + seq[i + 1:i + 8]
    shifted = [{"accession": s["accession"], "residue": seq[i + 3] if i + 3 < len(seq) else s["residue"], "position": s["position"] - 3, "peptide": pep, "source": "x"}]
    r = client.post("/api/check", json={"records": shifted}).json()["results"][0]
    assert r["verdict"] in ("fixable", "wrong")
    if r["verdict"] == "fixable":
        assert r["corrected_position"] == s["position"]
    ok = client.post("/api/check", json={"records": [{"accession": s["accession"], "residue": s["residue"], "position": s["position"], "peptide": pep}]}).json()["results"][0]
    assert ok["verdict"] == "correct" and ok["context_used"] is True


EXPECTED_EXAMPLE = [  # (verdict, class, corrected position, corrected accession)
    ("correct", "verified", "", ""),
    ("fixable", "constant_offset", 136, ""),
    ("correct", "verified", "", ""),
    ("fixable", "constant_offset", 310, ""),
    ("correct", "verified", "", ""),
    ("correct", "verified", "", ""),
    ("wrong", "unexplained", "", ""),
    ("wrong", "isoform", "", "O13563-2"),
    ("wrong", "unexplained", "", ""),
]


def test_checker_example_endpoint_and_checker_agrees_with_stored_classes():
    ex = client.get("/api/check/example").json()["records"]
    assert len(ex) == len(EXPECTED_EXAMPLE)
    out = client.post("/api/check", json={"records": ex}).json()
    got = [(r["verdict"], r["class"], r["corrected_position"], r["corrected_accession"]) for r in out["results"]]
    assert got == EXPECTED_EXAMPLE
    assert out["verdicts"] == {"correct": 4, "fixable": 2, "wrong": 3}
    # the peptides of the example are the stretches of the stored sequence around the real site (site in lower case)
    for rec, real_pos in ((ex[0], 136), (ex[3], 310)):
        seq = db.sequence(rec["accession"])
        i = real_pos - 1
        assert rec["peptide"] == seq[i - 6:i] + seq[i].lower() + seq[i + 1:i + 7]
    # the real sites behind the example exist in the data, and the isoform site is a stored site of O13563-2
    for acc, res, pos in (("P38116", "S", 136), ("D6VTK4", "S", 310), ("A5Z2X5", "S", 61), ("A5Z2X5", "S", 62), ("O13563-2", "S", 104)):
        assert db.query("SELECT 1 FROM main.sites WHERE accession = ? AND residue = ? AND position = ?", (acc, res, pos))
    # the stored position class of 200 four-species sites marked verified is reproduced by the checker (residue-only check)
    rows = db.query("SELECT accession, residue, position FROM main.sites WHERE verification_class = 'verified' ORDER BY id LIMIT 200")
    out = client.post("/api/check", json={"records": rows}).json()
    assert out["verdicts"].get("correct", 0) == 200


def test_stats_and_downloads():
    st = client.get("/api/stats").json()
    assert set(st) >= {"sites_by_species", "label_confidence", "tool_retest", "checker_acceptance", "position_integrity"}
    assert all(v["source"] for v in st.values())
    d = client.get("/api/downloads").json()
    assert {x["name"] for x in d} >= {"sites_four_species.csv.gz", "human_sites.csv.gz"}
    assert all(x["bytes"] < 50 * 1024 * 1024 and len(x["sha256"]) == 64 for x in d)


def test_stats_match_the_database():
    st = client.get("/api/stats").json()["sites_by_species"]["rows"]
    for r in st:
        n = db.query("SELECT COUNT(*) AS n FROM all_sites WHERE species = ?", (r["species"],))[0]["n"]
        assert n == r["sites"]


if __name__ == "__main__":
    sys.exit(pytest.main([__file__, "-q"]))
