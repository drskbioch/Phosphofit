import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BrowseResult, BrowseSummary, get } from "../lib/api";
import { CLASS_LABEL, f3, n0, SPECIES_ITEMS } from "../lib/format";
import { ErrorNote, Field, Loading, Pager, PageTitle, TierBadge, useLoad } from "../components/ui";

const TIERS = ["Gold", "Silver", "Bronze", "untiered"];

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const species = params.get("species") ?? "";
  const tier = params.get("tier") ?? "";
  const residue = params.get("residue") ?? "";
  const verification = params.get("verification") ?? "";
  const page = Number(params.get("page") ?? "1") || 1;
  const [size] = useState(50);
  const summary = useLoad(() => get<BrowseSummary>("/api/browse/summary"), []);
  const list = useLoad(() => get<BrowseResult>("/api/browse/sites", { species, tier, residue, verification, page, page_size: size }), [species, tier, residue, verification, page]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    p.delete("page");
    setParams(p);
  };

  const matrix = (() => {
    if (!summary.data) return [];
    const m = new Map<string, Record<string, number>>();
    for (const r of summary.data.rows) {
      const row = m.get(r.species_code) ?? {};
      row[r.tier] = (row[r.tier] ?? 0) + r.sites;
      row.all = (row.all ?? 0) + r.sites;
      m.set(r.species_code, row);
    }
    return SPECIES_ITEMS.filter((s) => m.has(s.code)).map((s) => ({ ...s, counts: m.get(s.code)! }));
  })();

  return (
    <div className="space-y-5 ubi">
      <PageTitle title="Browse" lead="Click a count to list those sites, or set the filters. Gold, Silver and Bronze are evidence tiers of the four species; human sites carry a localisation probability instead." />
      <section className="card tbl-wrap" aria-label="Counts by species and tier">
        {summary.loading && <Loading />}
        {summary.error !== null && <ErrorNote error={summary.error} />}
        {matrix.length > 0 && (
          <table className="tbl">
            <thead><tr><th>Species</th>{TIERS.map((t) => <th key={t} className="num">{t === "untiered" ? "No tier" : t}</th>)}<th className="num">All sites</th></tr></thead>
            <tbody>
              {matrix.map((s) => (
                <tr key={s.code}>
                  <td className="italic wd">{s.label}</td>
                  {TIERS.map((t) => (
                    <td key={t} className="num">
                      {s.counts[t] ? <button className="underline" style={{ color: "var(--accent)" }} onClick={() => setParams(new URLSearchParams({ species: s.code, tier: t }))}>{n0(s.counts[t])}</button> : <span className="text-muted">0</span>}
                    </td>
                  ))}
                  <td className="num"><button className="underline" style={{ color: "var(--accent)" }} onClick={() => setParams(new URLSearchParams({ species: s.code }))}>{n0(s.counts.all)}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Filters">
        <Field label="Species"><select className="field" value={species} onChange={(e) => set("species", e.target.value)}><option value="">All</option>{SPECIES_ITEMS.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</select></Field>
        <Field label="Tier"><select className="field" value={tier} onChange={(e) => set("tier", e.target.value)}><option value="">All</option>{TIERS.map((t) => <option key={t} value={t}>{t === "untiered" ? "No tier" : t}</option>)}</select></Field>
        <Field label="Residue"><select className="field" value={residue} onChange={(e) => set("residue", e.target.value)}><option value="">All</option>{["S", "T", "Y"].map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Position check"><select className="field" value={verification} onChange={(e) => set("verification", e.target.value)}><option value="">All</option>{["verified", "constant_offset", "sequence_changed_fixable", "unexplained"].map((t) => <option key={t} value={t}>{CLASS_LABEL[t]}</option>)}</select></Field>
      </section>

      <section className="card tbl-wrap" aria-label="Sites">
        {list.loading && <div className="p-4"><Loading what="sites" /></div>}
        {list.error !== null && <div className="p-4"><ErrorNote error={list.error} /></div>}
        {list.data && (
          <>
            <p className="px-4 pt-3 text-sm text-muted">{n0(list.data.total)} sites</p>
            <table className="tbl">
              <thead><tr><th>Protein</th><th>Species</th><th>Site</th><th>Tier</th><th className="num">Localisation prob.</th><th className="num">Data sets</th><th>Position check</th><th>Licence</th></tr></thead>
              <tbody>
                {list.data.rows.map((r, i) => (
                  <tr key={r.accession + r.position + r.residue + i}>
                    <td className="id nw"><Link to={`/protein/${r.accession}`}>{r.accession}</Link></td>
                    <td className="italic wd">{r.species}</td>
                    <td className="nw"><Link to={`/site/${r.accession}/${r.position}`}>{r.residue}{r.position}</Link></td>
                    <td className="nw"><TierBadge tier={r.tier} /></td>
                    <td className="num">{f3(r.localisation_prob)}</td>
                    <td className="num">{n0(r.supporting_datasets)}</td>
                    <td>{CLASS_LABEL[r.verification_class] ?? r.verification_class}</td>
                    <td className="nw">{r.source_licence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-3"><Pager page={page} pages={Math.min(Math.ceil(list.data.total / size), 100000)} onPage={(p) => { const q = new URLSearchParams(params); q.set("page", String(p)); setParams(q); }} /></div>
          </>
        )}
      </section>
    </div>
  );
}
