import { CheckRecord } from "./api";

export interface Parsed { records: CheckRecord[]; skipped: number; message: string | null }

const NAMES = ["accession", "residue", "position", "peptide", "peptide_site", "source"] as const;

/** Reads a tab, comma or semicolon separated list. A header row with the column names is used when present; without
 *  a header the columns are taken as accession, residue, position (and peptide, peptide_site, source if more are given). */
export function parseSites(text: string): Parsed {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length === 0) return { records: [], skipped: 0, message: "Paste or upload a list first." };
  const delim = lines[0].includes("\t") ? "\t" : lines[0].includes(";") ? ";" : lines[0].includes(",") ? "," : /\s+/;
  const split = (l: string) => l.split(delim).map((c) => c.trim().replace(/^"|"$/g, ""));
  let first = split(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = first.includes("accession") || first.includes("position");
  let idx: Record<string, number> = {};
  let body = lines;
  if (hasHeader) {
    first.forEach((c, i) => { if ((NAMES as readonly string[]).includes(c)) idx[c] = i; });
    body = lines.slice(1);
    const missing = ["accession", "residue", "position"].filter((c) => !(c in idx));
    if (missing.length) return { records: [], skipped: 0, message: `The header lacks the column(s): ${missing.join(", ")}.` };
  } else {
    first = [];
    NAMES.forEach((n, i) => (idx[n] = i));
  }
  const records: CheckRecord[] = [];
  let skipped = 0;
  for (const l of body) {
    const c = split(l);
    const pos = parseInt(c[idx.position] ?? "", 10);
    if (!c[idx.accession] || !c[idx.residue] || !Number.isFinite(pos)) { skipped++; continue; }
    const r: CheckRecord = { accession: c[idx.accession], residue: c[idx.residue], position: pos };
    if (idx.peptide !== undefined && c[idx.peptide]) r.peptide = c[idx.peptide];
    const ps = parseInt(c[idx.peptide_site] ?? "", 10);
    if (idx.peptide_site !== undefined && Number.isFinite(ps)) r.peptide_site = ps;
    if (idx.source !== undefined && c[idx.source]) r.source = c[idx.source];
    records.push(r);
  }
  if (records.length === 0) return { records, skipped, message: "No valid row found. Each row needs an accession, a residue letter and a position." };
  return { records, skipped, message: null };
}
