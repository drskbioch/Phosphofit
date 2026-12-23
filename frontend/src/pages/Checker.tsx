import { ChangeEvent, useState } from "react";
import { Link } from "react-router-dom";
import { CheckRecord, CheckResponse, get, post } from "../lib/api";
import { parseSites } from "../lib/parseSites";
import { CLASS_LABEL, n0 } from "../lib/format";
import { ErrorNote, Notice, PageTitle, VerdictBadge } from "../components/ui";

const MAX = 2000;

function toTsv(records: CheckRecord[], res: CheckResponse) {
  const head = ["accession", "residue", "position", "peptide", "peptide_site", "source", "class", "verdict", "corrected_position", "corrected_accession", "evidence", "context_used"];
  const rows = res.results.map((r, i) => {
    const o = records[i];
    return [o.accession, o.residue, o.position, o.peptide ?? "", o.peptide_site ?? "", o.source ?? "", r.class, r.verdict, r.corrected_position, r.corrected_accession, r.evidence, r.context_used].join("\t");
  });
  return [head.join("\t"), ...rows].join("\n") + "\n";
}

const VERDICT_COLOR: Record<string, string> = { correct: "#059669", fixable: "#d97706", wrong: "#dc2626", not_checkable: "#5c7a96" };

export default function Checker() {
  const [text, setText] = useState("");
  const [records, setRecords] = useState<CheckRecord[]>([]);
  const [res, setRes] = useState<CheckResponse | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setErr(null); setRes(null); setMsg(null);
    const p = parseSites(text);
    if (p.message) { setMsg(p.message); return; }
    if (p.records.length > MAX) { setMsg(`The list has ${n0(p.records.length)} rows; at most ${n0(MAX)} can be checked at a time. Split the list.`); return; }
    setBusy(true);
    try {
      const r = await post<CheckResponse>("/api/check", { records: p.records });
      setRecords(p.records);
      setRes(r);
      if (p.skipped) setMsg(`${p.skipped} row(s) without a valid accession, residue or position were skipped.`);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  const example = async () => {
    setErr(null);
    try {
      const r = await get<{ records: CheckRecord[] }>("/api/check/example");
      const rows = [["accession", "residue", "position", "peptide"], ...r.records.map((x) => [x.accession, x.residue, String(x.position), x.peptide ?? ""])];
      const w = [0, 1, 2].map((c) => Math.max(...rows.map((x) => x[c].length)) + 3);
      setText(rows.map((x) => (x[0].padEnd(w[0]) + x[1].padEnd(w[1]) + x[2].padEnd(w[2]) + x[3]).trimEnd()).join("\n"));
    } catch (e) { setErr(e); }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2_000_000) { setMsg("The file is larger than 2 MB."); return; }
    setText(await f.text());
  };

  const download = () => {
    if (!res) return;
    const url = URL.createObjectURL(new Blob([toTsv(records, res)], { type: "text/tab-separated-values" }));
    const a = document.createElement("a");
    a.href = url; a.download = "site_check_result.tsv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 ubi">
      <PageTitle title="Site Checker" lead="Paste a list of phosphosites (UniProt accession, residue, position, and optionally the peptide) and see whether each position is correct on the current UniProt sequence, fixable with a corrected position, or wrong." />
      <section className="card p-4 space-y-3">
        <label className="block text-sm font-medium text-muted" htmlFor="sites">Site list (tab, comma or semicolon separated; a header row with accession, residue, position is recommended)</label>
        <textarea id="sites" wrap="off" className="field font-mono text-sm" rows={11} value={text} onChange={(e) => setText(e.target.value)} placeholder={"accession  residue  position  peptide\nP38116     S        136       DQPGALsASEVSK"} spellCheck={false} />
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn btn-primary" onClick={run} disabled={busy || !text.trim()}>{busy ? "Checking…" : "Check sites"}</button>
          <button className="btn btn-ghost" onClick={example} type="button">Load an example</button>
          <label className="btn btn-ghost cursor-pointer">Upload a file<input type="file" accept=".tsv,.csv,.txt" className="sr-only" onChange={onFile} /></label>
          <span className="text-xs text-muted">At most {n0(MAX)} rows per check. The list is sent to the data service and is not stored.</span>
        </div>
      </section>

      {msg && <Notice kind="warn">{msg}</Notice>}
      {err !== null && <ErrorNote error={err} />}

      {res && (
        <section className="space-y-3" aria-label="Result">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4" aria-label="Verdict counts">
            <div className="stat" style={{ ["--c" as string]: "#2563eb" }}><div className="k">Sites checked</div><div className="v">{n0(res.n)}</div></div>
            {Object.entries(res.verdicts).map(([v, n]) => (
              <div key={v} className="stat" style={{ ["--c" as string]: VERDICT_COLOR[v] ?? "#5c7a96" }}>
                <div className="k"><VerdictBadge verdict={v} /></div>
                <div className="v">{n0(n)}</div>
              </div>
            ))}
          </div>
          <div className="flex"><button className="btn btn-ghost ml-auto" onClick={download}>Download result (TSV)</button></div>
          <div className="info-box px-4 py-3 text-sm"><strong>Note: </strong>{res.note}</div>
          <div className="card tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Accession</th><th>Residue</th><th className="num">Position</th><th>Verdict</th><th>Class</th><th className="num">Corrected position</th><th>Evidence</th></tr></thead>
              <tbody>
                {res.results.slice(0, 500).map((r, i) => (
                  <tr key={i}>
                    <td className="id nw">{r.accession ? <Link to={`/protein/${r.accession}`}>{r.accession}</Link> : records[i]?.accession}</td>
                    <td>{r.residue}</td><td className="num">{r.position}</td>
                    <td className="nw"><VerdictBadge verdict={r.verdict} /></td>
                    <td className="min-w-[8rem]">{CLASS_LABEL[r.class] ?? r.class}</td>
                    <td className="num">{r.corrected_position}</td>
                    <td className="min-w-[11rem] text-muted">{r.corrected_accession ? `Position matches isoform ${r.corrected_accession}` : r.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {res.results.length > 500 && <p className="px-4 py-3 text-sm text-muted">The first 500 rows are shown; the downloaded file holds all {n0(res.results.length)}.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
