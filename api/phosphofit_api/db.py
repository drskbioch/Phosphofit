"""Read-only access to the release data (SQLite files built by scripts/build_data.py)."""
import json
import os
import re
import sqlite3
import threading
import zlib
from collections.abc import Mapping
from functools import lru_cache

from .checker.classify import Reference

DATA_DIR = os.environ.get("PHOSPHOFIT_DATA_DIR") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
_lock = threading.RLock()
_conn = None
_pconn = None


def _uri(name):
    return "file:" + os.path.join(DATA_DIR, name).replace("\\", "/").replace(" ", "%20") + "?mode=ro&immutable=1"


def sites_conn():
    """sites of the four species (main) and human sites (attached as h), seen together as the view all_sites"""
    global _conn
    if _conn is None:
        with _lock:
            if _conn is None:
                c = sqlite3.connect(_uri("phosphofit_sites.sqlite"), uri=True, check_same_thread=False)
                c.row_factory = sqlite3.Row
                c.execute("ATTACH DATABASE ? AS h", (_uri("phosphofit_human.sqlite"),))
                c.execute("CREATE TEMP VIEW all_sites AS SELECT * FROM main.sites UNION ALL SELECT * FROM h.sites")
                _conn = c
    return _conn


def proteins_conn():
    global _pconn
    if _pconn is None:
        with _lock:
            if _pconn is None:
                c = sqlite3.connect(_uri("phosphofit_proteins.sqlite"), uri=True, check_same_thread=False)
                c.row_factory = sqlite3.Row
                _pconn = c
    return _pconn


def query(sql, params=()):
    with _lock:
        return [dict(r) for r in sites_conn().execute(sql, params).fetchall()]


def pquery(sql, params=()):
    with _lock:
        return [dict(r) for r in proteins_conn().execute(sql, params).fetchall()]


def read_json(name):
    with open(os.path.join(DATA_DIR, name), encoding="utf-8") as fh:
        return json.load(fh)


def meta():
    m = {r["key"]: json.loads(r["value"]) for r in query("SELECT key, value FROM meta")}
    m["species_counts"] = query("SELECT species, species_code, COUNT(*) AS sites, COUNT(DISTINCT accession) AS proteins FROM all_sites GROUP BY 1,2 ORDER BY 3 DESC")
    return m


@lru_cache(maxsize=4096)
def sequence(accession):
    rows = pquery("SELECT seq FROM proteins WHERE accession = ?", (accession,))
    return zlib.decompress(rows[0]["seq"]).decode("ascii") if rows else None


def protein_info(accession):
    rows = pquery("SELECT accession, base, species, length, source, licence FROM proteins WHERE accession = ?", (accession,))
    return rows[0] if rows else None


def isoforms_of(base):
    return [r["accession"] for r in pquery("SELECT accession FROM proteins WHERE base = ? ORDER BY accession", (base,))]


class _Seq(Mapping):
    def __getitem__(self, k):
        s = sequence(k)
        if s is None:
            raise KeyError(k)
        return s

    def __iter__(self):
        return iter(())

    def __len__(self):
        return 0

    def __contains__(self, k):
        return protein_info(k) is not None


class _Iso(Mapping):
    def __getitem__(self, k):
        v = isoforms_of(k)
        if not v:
            raise KeyError(k)
        return v

    def __iter__(self):
        return iter(())

    def __len__(self):
        return 0


class SqliteReference(Reference):
    """The checker's Reference over the sequences of the release; no sequence history is available on the web."""

    def __init__(self):
        self.seq = _Seq()
        self.isoforms = _Iso()
        self.history_dir = None
        self._hist = {}

    def has(self, acc):
        return protein_info(acc) is not None or protein_info(acc.split("-")[0]) is not None or bool(isoforms_of(acc.split("-")[0]))

    def history(self, base):
        return []


ACC = re.compile(r"^[A-Za-z0-9\-]{3,20}$")
