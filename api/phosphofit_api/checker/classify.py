"""NOT PREREGISTERED: OSF registration pending. Protocol frozen locally, version and SHA-256 are in the authors' freeze record.

Position check of site records against a reference set of protein sequences. Offline, standard library only.

The rules are those of the checker behind the database tables; this copy is the one released with the Phosphofit site checker
(the command-line version is released separately).

A record is (accession, residue, position) with an optional context: a peptide with the site's offset in it, or a
sequence window centred on the site. Padding ('_') is trimmed. A context shorter than MINCTX residues is not used (the record
is then checked on the residue alone). I and L are read as the same residue when contexts are compared (mass spectrometry
does not tell them apart).

Classes, the first that applies:
  verified                    the stated sequence has the stated residue at the stated position and the context matches there
  sequence_changed_fixable    matches at the stated position in an earlier sequence version of the same entry, and the context
                              (or, without context, the 15-residue window of the old version) occurs exactly once in the
                              current sequence, at a position that holds the residue. Needs sequence history (optional input).
  sequence_changed_not_fixable  matches an earlier version, but cannot be placed in the current sequence
  isoform                     matches at the stated position in another isoform of the same entry (or, for a stated isoform,
                              in the canonical sequence)
  constant_offset             the context occurs exactly once in the current sequence at position + k (k != 0), and every such
                              placed failure of that protein in the same source has the same k. Never without context.
  unexplained                 everything else
  not_in_reference            the accession (or the stated isoform) is not in the reference: the record cannot be checked
Without sequence history the class sequence_changed_* cannot be assigned; such a record falls into the classes below it
(usually unexplained or constant_offset). The checker never claims to know why a record fails beyond these classes.
"""
import os
import re

MINCTX = 7
HALF = 7
IL = str.maketrans("I", "L")
ACC_RE = re.compile(r"^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})(-\d+)?$")
PEP_MOD = re.compile(r"\[[^\]]*\]|\([^)]*\)")

VERDICT = {"verified": "correct", "sequence_changed_fixable": "fixable", "constant_offset": "fixable",
           "sequence_changed_not_fixable": "wrong", "isoform": "wrong", "unexplained": "wrong",
           "not_in_reference": "not_checkable"}
RANK = {"verified": 0, "sequence_changed_fixable": 1, "sequence_changed_not_fixable": 1, "isoform": 2, "offset_candidate": 3,
        "unexplained": 4}


def read_fasta(path):
    """-> list of (header, sequence); .gz is read transparently"""
    import gzip
    opener = gzip.open if path.endswith(".gz") else open
    out, h, buf = [], None, []
    with opener(path, "rt", encoding="utf-8") as fh:
        for ln in fh:
            ln = ln.rstrip("\n")
            if ln.startswith(">"):
                if h is not None:
                    out.append((h, "".join(buf)))
                h, buf = ln[1:], []
            elif ln:
                buf.append(ln.strip())
    if h is not None:
        out.append((h, "".join(buf)))
    return out


def parse_acc(s):
    """'sp|P12345-2|NAME' or 'P12345-2' -> 'P12345-2', or None"""
    s = (s or "").strip()
    if "|" in s:
        parts = s.split("|")
        s = parts[1] if len(parts) > 1 else s
    return s if ACC_RE.match(s) else None


class Reference:
    """Current sequences (accession, isoforms as ACC-n) and, optionally, a folder of earlier sequence versions.

    history_dir: a folder (or a list of folders, the first holding a file for the entry wins) with one FASTA file per entry, named <canonical accession>.fasta, versions oldest first, the last
    one the current sequence (the layout of the UniProt UniSave download). Without it no sequence-changed class is assigned."""

    def __init__(self, seq, history_dir=None):
        self.seq = dict(seq)
        self.isoforms = {}
        for a in self.seq:
            self.isoforms.setdefault(a.split("-")[0], []).append(a)
        self.history_dir = history_dir
        self._hist = {}

    @classmethod
    def from_parquet(cls, path, history_dir=None):
        import pandas as pd
        t = pd.read_parquet(path, columns=["accession", "sequence"])
        return cls(dict(zip(t.accession, t.sequence)), history_dir)

    @classmethod
    def from_fasta(cls, path, history_dir=None):
        seq = {}
        for h, s in read_fasta(path):
            a = parse_acc(h.split()[0]) or (h.split("|")[1] if "|" in h else None)
            if a:
                seq[a] = s
        return cls(seq, history_dir)

    @classmethod
    def load(cls, path, history_dir=None):
        if path.endswith(".parquet"):
            return cls.from_parquet(path, history_dir)
        return cls.from_fasta(path, history_dir)

    def has(self, acc):
        return acc in self.seq or acc.split("-")[0] in self.seq or acc.split("-")[0] in self.isoforms

    def history(self, base):
        """earlier and current versions of an entry, oldest first; [] if no history was supplied for it"""
        if base not in self._hist:
            seqs = []
            dirs = [self.history_dir] if isinstance(self.history_dir, str) else list(self.history_dir or [])
            for d in dirs:                       # the first folder that holds a non-empty file for the entry
                p = os.path.join(d, base + ".fasta")
                if os.path.exists(p) and os.path.getsize(p) > 0:
                    seqs = [s for _, s in read_fasta(p)]
                    break
            self._hist[base] = seqs
        return self._hist[base]


# ----------------------------------------------------------------------------------------------------- context handling
def strip_mods(p):
    return PEP_MOD.sub("", p).replace("_", "")


def clean_context(ctx, off):
    """trim '_' padding; -> (ctx, off) or (None, None) if unusable"""
    if not ctx:
        return None, None
    ctx = ctx.split(";")[0]
    lead = len(ctx) - len(ctx.lstrip("_"))
    ctx2 = ctx.strip("_")
    off2 = off - lead
    if len(ctx2) < MINCTX or not 1 <= off2 <= len(ctx2) or "_" in ctx2:
        return None, None
    return ctx2, off2


def parse_peptide(peptide, residue, site=None):
    """peptide text -> (context, [candidate offsets]). The site offset is `site` (1-based) if given; else the single
    lower-case residue of the peptide (AAsPK); else every position of the stated residue letter in the peptide."""
    if not peptide:
        return None, []
    p = strip_mods(peptide.strip())
    if not p or not p.replace("*", "").isalpha():
        return None, []
    if site is not None:
        return p.upper(), [int(site)]
    lower = [i + 1 for i, c in enumerate(p) if c.islower()]
    p = p.upper()
    if len(lower) == 1:
        return p, lower
    return p, [i + 1 for i, c in enumerate(p) if c == residue]


def _ctx_ok(seq, pos, ctx, off):
    st = pos - off
    return st >= 0 and st + len(ctx) <= len(seq) and seq[st:st + len(ctx)].translate(IL) == ctx.translate(IL)


def _matches(seq, pos, res, ctx, off):
    if not seq or pos < 1 or pos > len(seq) or seq[pos - 1] != res:
        return False
    return ctx is None or _ctx_ok(seq, pos, ctx, off)


def _unique_place(seq, ctx, off):
    """-> new 1-based site position if ctx occurs exactly once in seq (I read as L), else None"""
    seq, ctx = seq.translate(IL), ctx.translate(IL)
    i = seq.find(ctx)
    if i < 0 or seq.find(ctx, i + 1) >= 0:
        return None
    return i + off


# ----------------------------------------------------------------------------------------------------- classification
def classify(ref, acc, pos, res, ctx=None, off=None):
    """-> (class, detail, new position or None). A class 'offset_candidate' is resolved per protein and source by
    resolve_offsets."""
    ctx, off = clean_context(ctx, off) if ctx else (None, None)
    base = acc.split("-")[0]
    cur = ref.seq.get(acc)
    if cur is not None and _matches(cur, pos, res, ctx, off):
        return "verified", "", pos
    hist = ref.history(base)
    if cur is None and acc == base:
        if not hist:
            return "not_in_reference", "accession not in the reference", None
        cur = hist[-1]
        if _matches(cur, pos, res, ctx, off):
            return "verified", "current sequence taken from the history", pos
    if cur is None and acc != base and not ref.has(acc):
        return "not_in_reference", "accession not in the reference", None
    if cur is None and acc != base:
        return "not_in_reference", "stated isoform not in the reference", None
    canon = ref.seq.get(base) or (hist[-1] if hist else None)
    if acc == base:
        for old in hist[:-1]:
            if _matches(old, pos, res, ctx, off):
                if canon:
                    c, o = (ctx, off) if ctx else (old[max(0, pos - 1 - HALF):pos + HALF], min(pos, HALF + 1))
                    newp = _unique_place(canon, c, o) if len(c) >= MINCTX else None
                    if newp and canon[newp - 1] == res:
                        return "sequence_changed_fixable", "matches an earlier sequence version", newp
                return "sequence_changed_not_fixable", "matches an earlier sequence version", None
    for iso in ref.isoforms.get(base, []):
        if iso != acc and _matches(ref.seq[iso], pos, res, ctx, off):
            return "isoform", iso, None
    tgt = cur if cur is not None else canon
    if ctx and tgt:
        newp = _unique_place(tgt, ctx, off)
        if newp is not None and newp != pos and tgt[newp - 1] == res:
            return "offset_candidate", "", newp
    if acc == base and not hist:
        return "unexplained", "no sequence history supplied: a sequence change cannot be excluded", None
    return "unexplained", "", None


def classify_multi(ref, acc, pos, res, ctx, offs):
    """classify() for a record whose context may hold the site at several offsets: the best result over the candidate
    offsets (order of RANK; fixable before not fixable)."""
    if not ctx or not offs:
        return classify(ref, acc, pos, res)
    best = None
    for o in offs:
        r = classify(ref, acc, pos, res, ctx, o)
        if r[0] not in RANK:
            return r
        key = (RANK[r[0]], r[0] != "sequence_changed_fixable")
        if best is None or key < best[0]:
            best = (key, r)
    return best[1]


def resolve_offsets(rows):
    """rows: dicts with keys group (source), acc, pos, cls, newpos. An offset_candidate becomes constant_offset when every
    offset candidate of that protein in that group has the same k = newpos - pos, else unexplained."""
    ks = {}
    for r in rows:
        if r["cls"] == "offset_candidate":
            ks.setdefault((r["group"], r["acc"]), set()).add(r["newpos"] - r["pos"])
    for r in rows:
        if r["cls"] == "offset_candidate":
            if len(ks[(r["group"], r["acc"])]) == 1:
                r["cls"] = "constant_offset"
                r["detail"] = f"k={r['newpos'] - r['pos']:+d}"
            else:
                r["cls"], r["newpos"] = "unexplained", None
                r["detail"] = "offset not constant within the protein"
    return rows


def check_sites(ref, records):
    """records: list of dicts with accession, residue, position and optional peptide, peptide_site, source.
    -> list of result dicts (same order) with the keys: accession, residue, position, class, verdict, corrected_position,
    corrected_accession, evidence, context_used."""
    rows = []
    for i, rec in enumerate(records):
        acc = parse_acc(rec.get("accession", ""))
        res = (rec.get("residue") or "").strip().upper()
        try:
            pos = int(str(rec.get("position", "")).strip())
        except ValueError:
            pos = None
        row = dict(i=i, group=(rec.get("source") or "list"), acc=acc, pos=pos, res=res, detail="", newpos=None, ctx_used=False)
        if acc is None or pos is None or len(res) != 1 or not res.isalpha():
            row.update(cls="not_in_reference", detail="not a valid record (accession, residue and position are required)")
        else:
            site = rec.get("peptide_site")
            site = int(site) if str(site or "").strip().lstrip("-").isdigit() else None
            ctx, offs = parse_peptide(rec.get("peptide"), res, site)
            cls, detail, newp = classify_multi(ref, acc, pos, res, ctx, offs)
            row.update(cls=cls, detail=detail, newpos=newp, ctx_used=any(clean_context(ctx, o)[0] for o in offs) if ctx else False)
        rows.append(row)
    resolve_offsets(rows)
    out = []
    for r in rows:
        iso = r["detail"] if r["cls"] == "isoform" else ""
        out.append(dict(accession=r["acc"] or "", residue=r["res"], position=r["pos"] if r["pos"] is not None else "",
                        **{"class": r["cls"]}, verdict=VERDICT[r["cls"]],
                        corrected_position=r["newpos"] if r["cls"] in ("sequence_changed_fixable", "constant_offset") else "",
                        corrected_accession=iso, evidence=("" if r["cls"] == "verified" else r["detail"]),
                        context_used=r["ctx_used"]))
    return out
