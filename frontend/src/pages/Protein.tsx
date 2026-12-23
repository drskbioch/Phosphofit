import { Link, useParams } from "react-router-dom";
import { get, Protein } from "../lib/api";
import { CLASS_LABEL, f3, n0 } from "../lib/format";
import { ErrorNote, Loading, PageTitle, TierBadge, useLoad } from "../components/ui";

const tierColor = (t: string | null) => (t === "Gold" ? "var(--tier-gold)" : t === "Silver" ? "var(--tier-silver)" : t === "Bronze" ? "#4f87c4" : "var(--series-7)");

export default function ProteinPage() {
  const { accession = "" } = useParams();
  const { data, error, loading } = useLoad(() => get<Protein>(`/api/protein/${encodeURIComponent(accession)}`), [accession]);
  if (loading) return <Loading what="protein" />;
  if (error !== null) return <ErrorNote error={error} />;
  if (!data) return null;
  const siteAt = new Map<number, Protein["sites"][number]>();
  data.sites.forEach((s) => siteAt.set(s.position, s));
  const blocks: JSX.Element[] = [];
  for (let start = 0; start < data.sequence.length; start += 60) {
    const chunk = data.sequence.slice(start, start + 60);
    blocks.push(
      <div key={start} className="flex gap-3">
        <span className="text-muted select-none w-12 text-right shrink-0">{start + 1}</span>
        <span className="seq">
          {chunk.split("").map((ch, i) => {
            const pos = start + i + 1;
            const s = siteAt.get(pos);
            const gap = (i + 1) % 10 === 0 ? " " : "";
            return s ? (
              <Link key={pos} to={`/site/${data.accession}/${pos}`} className="site no-underline" style={{ background: tierColor(s.tier) }} title={`${s.residue}${pos}${s.tier ? ", " + s.tier : ""}`}>{ch}</Link>
            ) : (
              <span key={pos}>{ch}{gap}</span>
            );
          })}
        </span>
      </div>,
    );
  }
  return (
    <div className="space-y-5">
      <PageTitle title={data.accession} lead={<><span className="italic">{data.species}</span> · {n0(data.length)} residues · {n0(data.sites.length)} sites · sequence from {data.source} ({data.licence})</>} />
      {data.isoforms.length > 0 && (
        <p className="text-sm">Other entries of this protein: {data.isoforms.map((a) => <Link key={a} to={`/protein/${a}`} className="mr-2">{a}</Link>)}</p>
      )}
      <section className="card p-4" aria-label="Sequence">
        <h2 className="mb-2">Sequence</h2>
        <p className="text-xs text-muted mb-3">Phosphosites are highlighted; the colour is the tier (blue shades) and human sites without a tier are violet. Click a site for its record.</p>
        <div className="space-y-1 overflow-x-auto">{blocks}</div>
      </section>
      <section className="card tbl-wrap" aria-label="Sites">
        <h2 className="px-4 pt-4">Sites</h2>
        {data.sites.length === 0 ? (
          <p className="p-4 text-muted">No phosphosites of this release lie on this entry.</p>
        ) : (
          <table className="tbl">
            <thead><tr><th>Site</th><th>Species</th><th>Tier</th><th className="num">Localisation prob.</th><th className="num">Data sets</th><th className="num">PSMs</th><th>Position check</th><th>Source</th><th>Licence</th></tr></thead>
            <tbody>
              {data.sites.map((s, i) => (
                <tr key={s.position + s.residue + i}>
                  <td className="nw"><Link to={`/site/${data.accession}/${s.position}`}>{s.residue}{s.position}</Link></td>
                  <td className="italic wd">{s.species}</td>
                  <td className="nw"><TierBadge tier={s.tier} /></td>
                  <td className="num">{f3(s.localisation_prob)}</td>
                  <td className="num">{n0(s.supporting_datasets)}</td>
                  <td className="num">{n0(s.psm_count)}</td>
                  <td>{CLASS_LABEL[s.verification_class] ?? s.verification_class}{s.position_moved ? " (position moved)" : ""}</td>
                  <td className="id nw">{s.source_build}</td>
                  <td className="nw">{s.source_licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
