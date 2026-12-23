import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { get, PeptideHit, SearchResult } from "../lib/api";
import { n0, SPECIES_ITEMS } from "../lib/format";
import { ErrorNote, Field, Loading, Notice, PageTitle, TierBadge } from "../components/ui";

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const pep = params.get("peptide") ?? "";
  const species = params.get("species") ?? "";
  const [mode, setMode] = useState<"accession" | "peptide">(pep ? "peptide" : "accession");
  const [text, setText] = useState(mode === "peptide" ? pep : q);
  const [res, setRes] = useState<SearchResult | null>(null);
  const [pepRes, setPepRes] = useState<{ results: PeptideHit[]; limit_reached: boolean } | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErr(null);
    if (q.length >= 2) {
      setBusy(true);
      get<SearchResult>("/api/search", { q, species }).then((r) => { setRes(r); setPepRes(null); }).catch(setErr).finally(() => setBusy(false));
    } else if (pep.length >= 6) {
      setBusy(true);
      get<{ results: PeptideHit[]; limit_reached: boolean }>("/api/search/peptide", { seq: pep, species }).then((r) => { setPepRes(r); setRes(null); }).catch(setErr).finally(() => setBusy(false));
    } else {
      setRes(null);
      setPepRes(null);
    }
  }, [q, pep, species]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (mode === "accession") next.q = text.trim();
    else next.peptide = text.trim();
    if (species) next.species = species;
    setParams(next);
  };

  return (
    <div>
      <PageTitle title="Search" lead="Search by UniProt accession (a prefix is enough), add a site such as S123 to see whether it is in the data, or find the proteins that contain a peptide. To test a whole list of sites use the Site Checker." />
      <p className="text-sm mt-1"><Link to="/checker">Open the Site Checker</Link></p>
      <form onSubmit={submit} className="card p-4 grid gap-3 md:grid-cols-[1fr_14rem_auto] items-end">
        <div>
          <div role="tablist" className="flex gap-2 mb-2">
            {(["accession", "peptide"] as const).map((m) => (
              <button type="button" key={m} role="tab" aria-selected={mode === m} className={"btn " + (mode === m ? "btn-primary" : "btn-ghost")} onClick={() => { setMode(m); setText(""); }}>
                {m === "accession" ? "Accession / site" : "Peptide"}
              </button>
            ))}
          </div>
          <Field label={mode === "accession" ? "Accession, optionally followed by a site" : "Peptide sequence (at least 6 letters)"}>
            <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "accession" ? "P38116   or   P38116 S136" : "e.g. DQPGALSASEVSK"} maxLength={60} required minLength={mode === "accession" ? 2 : 6} />
          </Field>
        </div>
        <Field label="Species">
          <select className="field" value={species} onChange={(e) => { const p = new URLSearchParams(params); if (e.target.value) p.set("species", e.target.value); else p.delete("species"); setParams(p); }}>
            <option value="">All species</option>
            {SPECIES_ITEMS.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
          </select>
        </Field>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      <div className="mt-4 space-y-3">
        {busy && <Loading what="results" />}
        {err !== null && <ErrorNote error={err} />}
        {res && (
          <div className="card tbl-wrap">
            <p className="px-4 pt-3 text-sm text-muted">{n0(res.total)} protein{res.total === 1 ? "" : "s"} found{res.total > res.results.length ? `; the first ${res.results.length} are shown (narrow the query to see others)` : ""}.</p>
            {res.results.length === 0 ? (
              <p className="p-4"><Notice>No protein in this release matches. Check the accession, or try the first letters only.</Notice></p>
            ) : (
              <table className="tbl">
                <thead><tr><th>Accession</th><th>Species</th><th className="num">Length</th><th className="num">Sites</th></tr></thead>
                <tbody>
                  {res.results.map((r) => (
                    <tr key={r.accession + r.species}>
                      <td><Link to={`/protein/${r.accession}`}>{r.accession}</Link></td>
                      <td className="italic">{r.species}</td>
                      <td className="num">{n0(r.length)}</td>
                      <td className="num">{n0(r.sites)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
        {pepRes && (
          <div className="card tbl-wrap">
            {pepRes.results.length === 0 ? (
              <p className="p-4"><Notice>No protein sequence in this release contains the peptide (isoleucine and leucine are treated as equal).</Notice></p>
            ) : (
              <table className="tbl">
                <thead><tr><th>Accession</th><th>Species</th><th className="num">Peptide at</th><th>Sites inside the peptide</th></tr></thead>
                <tbody>
                  {pepRes.results.map((h) => (
                    <tr key={h.accession}>
                      <td><Link to={`/protein/${h.accession}`}>{h.accession}</Link></td>
                      <td className="italic">{h.species}</td>
                      <td className="num">{h.start}–{h.end}</td>
                      <td>{h.sites.length ? h.sites.map((s) => <span key={s.position + s.residue} className="mr-3 whitespace-nowrap"><Link to={`/site/${h.accession}/${s.position}`}>{s.residue}{s.position}</Link> <TierBadge tier={s.tier} /></span>) : <span className="text-muted">none</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {pepRes.limit_reached && <p className="px-4 pb-3 text-sm text-muted">The list stops at the first matches found.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
