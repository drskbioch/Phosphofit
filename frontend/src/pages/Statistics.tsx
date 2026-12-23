import { DownloadItem, get, Stats } from "../lib/api";
import { bytes, f3, f4, n0, signed } from "../lib/format";
import { ErrorNote, Loading, Notice, PageTitle, useLoad } from "../components/ui";
import { ChartFrame, IntervalChart, IntervalRow, Legend, StackedBars, StackRow } from "../components/charts";

const SPECIES_LABEL: Record<string, string> = { yeast: "S. cerevisiae", tg: "T. gondii", rice: "O. sativa", pf: "P. falciparum", "Homo sapiens": "H. sapiens", "Saccharomyces cerevisiae": "S. cerevisiae", "Toxoplasma gondii": "T. gondii", "Oryza sativa": "O. sativa", "Plasmodium falciparum": "P. falciparum" };
const short = (s: string) => SPECIES_LABEL[s] ?? s;

const INTEGRITY_SOURCES: [string, string][] = [
  ["yeast build, yeast_all", "Yeast build"], ["tg build, published tiers", "T. gondii build"], ["rice build, published tiers", "Rice build"],
  ["pf build, published tiers", "P. falciparum build"], ["pride_human, all 63 datasets", "Human, 63 data sets"], ["pxd012174", "Human, PXD012174"],
  ["biogrid_yeast", "BioGRID yeast"], ["biogrid_human", "BioGRID human"],
];
const GROUPS: { name: string; color: string; match: (c: string) => boolean }[] = [
  { name: "Position confirmed", color: "var(--series-3)", match: (c) => c === "verified" },
  { name: "Constant offset", color: "var(--series-1)", match: (c) => c === "constant offset" },
  { name: "Sequence changed", color: "var(--series-4)", match: (c) => c.startsWith("sequence changed") },
  { name: "Other isoform", color: "var(--series-7)", match: (c) => c === "isoform" },
  { name: "Entry deleted, merged or not available", color: "var(--series-5)", match: (c) => ["accession deleted", "accession demerged", "accession merged", "no UniProt entry", "sequence not available", "not verified (species-build check)"].includes(c) },
  { name: "Unexplained", color: "var(--series-8)", match: (c) => c === "unexplained" },
];
const TOOL_ORDER = ["MusiteDeep", "LMPhosSite", "PTMGPT2", "CLASPP"];
const TIER_COLOR: Record<string, string> = { Gold: "var(--tier-gold)", Silver: "var(--tier-silver)", Bronze: "var(--tier-bronze)", untiered: "var(--muted)" };

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="tbl">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={typeof c === "number" || /^[+\u2212\-]?\d/.test(String(c)) ? "num" : ""}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

export default function Statistics() {
  const st = useLoad(() => get<Stats>("/api/stats"), []);
  const dl = useLoad(() => get<DownloadItem[]>("/api/downloads"), []);
  const s = st.data;

  let tierRows: StackRow[] = [];
  let integrityRows: StackRow[] = [];
  let conf: IntervalRow[] = [];
  let tools: IntervalRow[] = [];
  let acc: IntervalRow[] = [];
  if (s) {
    const bySp = new Map<string, Record<string, number>>();
    s.sites_by_species_tier.rows.forEach((r) => bySp.set(r.species, { ...(bySp.get(r.species) ?? {}), [r.tier]: r.sites }));
    const order = ["Saccharomyces cerevisiae", "Toxoplasma gondii", "Oryza sativa", "Plasmodium falciparum"];
    tierRows = [...bySp.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([sp, t]) => ({ label: short(sp), segments: ["Gold", "Silver", "Bronze", "untiered"].filter((k) => t[k]).map((k) => ({ name: k === "untiered" ? "No tier" : k, value: t[k], color: TIER_COLOR[k] })) }));
    integrityRows = INTEGRITY_SOURCES.map(([src, label]) => ({
      label,
      segments: GROUPS.map((g) => ({ name: g.name, color: g.color, value: s.position_integrity.rows.filter((r) => r.source === src && g.match(r.class)).reduce((a, r) => a + r.records, 0) })).filter((x) => x.value > 0),
    }));
    conf = s.label_confidence.rows.map((r) => ({ label: short(r.species === "tg" ? "Toxoplasma gondii" : r.species === "pf" ? "Plasmodium falciparum" : r.species === "rice" ? "Oryza sativa" : "Saccharomyces cerevisiae"), series: 0, est: r.estimate, lo: r.lo95, hi: r.hi95 }));
    const pools = ["63 data sets", "42 data sets"];
    tools = s.tool_retest.rows.filter((r) => TOOL_ORDER.includes(r.tool)).sort((a, b) => TOOL_ORDER.indexOf(a.tool) - TOOL_ORDER.indexOf(b.tool) || pools.indexOf(a.pool) - pools.indexOf(b.pool)).map((r) => ({ label: r.tool, series: pools.indexOf(r.pool), est: r.difference, lo: r.lo95, hi: r.hi95 }));
    const lab = (l: string, v: string) => `${l === "clean" ? "Correct sites" : l === "isoform" ? "Wrong isoform" : l === "offset" ? "Shifted position" : l === "sequence_changed" ? "Older sequence version" : "Wrong residue letter"}, ${v === "context" ? "with peptide" : "residue only"}`;
    acc = s.checker_acceptance.rows.map((r) => ({ label: lab(r.list, r.variant), series: 0, est: r.share_flagged, lo: r.share_flagged, hi: r.share_flagged }));
  }

  return (
    <div className="space-y-6 ubi">
      <PageTitle title="Statistics / Downloads" lead="What the data hold, how reliable the stored positions are, what the study found about evidence tiers and four published predictors, and the tables to download. Every chart has a table view and names the file its numbers come from." />
      {st.loading && <Loading what="statistics" />}
      {st.error !== null && <ErrorNote error={st.error} />}

      {s && (
        <div className="grid gap-5">
          <ChartFrame title="Sites by species and evidence tier" caption="The four species carry the published Gold, Silver and Bronze tiers; the human sites have no tier."
            source={s.sites_by_species_tier.source}
            table={<Table head={["Species", "Tier", "Sites"]} rows={s.sites_by_species_tier.rows.map((r) => [short(r.species), r.tier === "untiered" ? "No tier" : r.tier, n0(r.sites)])} />}>
            <Legend items={[{ name: "Gold", color: TIER_COLOR.Gold }, { name: "Silver", color: TIER_COLOR.Silver }, { name: "Bronze", color: TIER_COLOR.Bronze }]} />
            <StackedBars rows={tierRows} fmt={n0} direct ariaLabel="Stacked bars of the number of sites per tier for each species" />
          </ChartFrame>

          <ChartFrame title="Are the stated positions right?" caption="Share of records in each source whose stated residue and position are correct on the current UniProt sequence, and why the others are not. Bars are scaled to 100%."
            source={s.position_integrity.source}
            table={<Table head={["Source", "Class", "Records", "Share (%)"]} rows={s.position_integrity.rows.filter((r) => INTEGRITY_SOURCES.some(([k]) => k === r.source)).map((r) => [r.source, r.class, n0(r.records), r.percent.toFixed(2)])} />}>
            <Legend items={GROUPS.map((g) => ({ name: g.name, color: g.color }))} />
            <StackedBars rows={integrityRows} percent fmt={n0} ariaLabel="Stacked bars of the share of records by position check result for each source" />
          </ChartFrame>

          <ChartFrame title="Does the evidence tier predict held-out sites?" caption="Difference in AUPRC between a model trained on Gold sites and one trained on Bronze sites, tested on held-out Gold sites (serine and threonine; same number of training sites per tier). Dots are estimates, lines are 95% intervals of the protein-cluster bootstrap. Values above zero favour Gold."
            source={s.label_confidence.source}
            table={<Table head={["Species", "Gold minus Bronze", "95% interval", "Decision"]} rows={s.label_confidence.rows.map((r) => [short(r.species === "tg" ? "Toxoplasma gondii" : r.species === "pf" ? "Plasmodium falciparum" : r.species === "rice" ? "Oryza sativa" : "Saccharomyces cerevisiae"), signed(r.estimate, 4), `${signed(r.lo95, 4)} to ${signed(r.hi95, 4)}`, r.decision])} />}>
            <IntervalChart rows={conf} seriesNames={["Gold minus Bronze"]} xLabel="AUPRC difference, Gold minus Bronze" fmt={(v) => v.toFixed(2)} ariaLabel="Gold minus Bronze AUPRC difference with 95% intervals for four species" />
          </ChartFrame>

          <ChartFrame title="Four published predictors against a reference model, on human sites newer than their training" caption="AUPRC of each tool minus AUPRC of a reference model trained on one 2019 human data set, on the same sites (serine and threonine, localisation probability at least 0.75). Descriptive: the tools are tested on different positives, so the bars are not a ranking."
            source={s.tool_retest.source}
            table={<Table head={["Tool", "Data sets", "Tool AUPRC", "Reference AUPRC", "Difference", "95% interval"]} rows={s.tool_retest.rows.filter((r) => TOOL_ORDER.includes(r.tool)).sort((a, b) => TOOL_ORDER.indexOf(a.tool) - TOOL_ORDER.indexOf(b.tool) || a.pool.localeCompare(b.pool, undefined, { numeric: true })).map((r) => [r.tool, r.pool, f4(r.tool_auprc), f4(r.baseline_auprc), signed(r.difference, 4), `${signed(r.lo95, 4)} to ${signed(r.hi95, 4)}`])} />}>
            <Legend items={[{ name: "All 63 human data sets", color: "var(--series-1)" }, { name: "42 data sets that state phospho-enrichment and phospho as a variable modification", color: "var(--series-2)" }]} />
            <IntervalChart rows={tools} seriesNames={["63 data sets", "42 data sets"]} xLabel="AUPRC of the tool minus AUPRC of the reference model" fmt={(v) => v.toFixed(2)} ariaLabel="AUPRC difference to the reference model for four tools in two data set pools" />
          </ChartFrame>

          <ChartFrame title="What the Site Checker flags (planted errors)" caption="Share of records flagged as not correct, in lists where errors were planted in sites of the release. The checker on this site uses no sequence history. Records that match an older sequence version are still flagged and are given the corrected position as another class; a residue alone cannot expose a shifted position."
            source={s.checker_acceptance.source}
            table={<Table head={["List", "Information given", "Records", "Flagged", "Share flagged", "Corrected position found"]} rows={s.checker_acceptance.rows.map((r) => [r.list === "clean" ? "Correct sites (no error)" : r.list, r.variant === "context" ? "peptide" : "residue only", n0(r.n), n0(r.flagged), f3(r.share_flagged), n0(r.fixed_at_true_position_any_class)])} />}>
            <IntervalChart rows={acc} seriesNames={["Share flagged"]} xLabel="Share of records flagged (0 is right for correct sites, 1 for planted errors)" fmt={(v) => v.toFixed(1)} zero={false} domain={[0, 1]} left={230} ariaLabel="Share of records flagged for each planted error type" />
          </ChartFrame>
        </div>
      )}

      <section className="card p-5" aria-label="Downloads">
        <h2 className="mb-1">Downloads</h2>
        <p className="text-sm text-muted mb-3">Every row of the data tables states its source build and licence (CC0, CC BY, CC BY 4.0 or MIT); keep those statements when you reuse the data, and give credit where the licence asks for it.</p>
        {dl.loading && <Loading what="download list" />}
        {dl.error !== null && <ErrorNote error={dl.error} />}
        {dl.data && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>File</th><th>Content</th><th className="num">Rows</th><th className="num">Size</th><th>Licence</th><th>SHA-256</th></tr></thead>
              <tbody>
                {dl.data.map((d) => (
                  <tr key={d.name}>
                    <td><a href={`/downloads/${d.name}`} download>{d.name}</a></td>
                    <td className="max-w-xs">{d.description}</td>
                    <td className="num">{n0(d.rows)}</td><td className="num">{bytes(d.bytes)}</td><td>{d.licence}</td>
                    <td className="font-mono text-xs break-all max-w-[14rem]">{d.sha256}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Notice>The study is not preregistered: the analysis plan was fixed and checksummed locally before any model was trained, and was not registered in a public registry.</Notice>
    </div>
  );
}
