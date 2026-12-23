import { Link, useParams } from "react-router-dom";
import { get, SiteDetail } from "../lib/api";
import { CLASS_LABEL, f3, n0 } from "../lib/format";
import { ErrorNote, Loading, PageTitle, TierBadge, useLoad } from "../components/ui";

export default function SitePage() {
  const { accession = "", position = "" } = useParams();
  const { data, error, loading } = useLoad(() => get<SiteDetail>(`/api/site/${encodeURIComponent(accession)}/${encodeURIComponent(position)}`), [accession, position]);
  if (loading) return <Loading what="site" />;
  if (error !== null) return <ErrorNote error={error} />;
  if (!data) return null;
  const centre = data.position - data.window_start;
  return (
    <div className="space-y-5">
      <PageTitle title={`${data.residue_in_sequence}${data.position} of ${data.accession}`} lead={<><Link to={`/protein/${data.accession}`}>Whole protein</Link> · residue {data.residue_in_sequence} at position {n0(data.position)} on the current sequence</>} />
      <section className="card p-4">
        <h2 className="mb-2">Sequence around the site</h2>
        <p className="seq">
          {data.window.split("").map((ch, i) => (i === centre ? <span key={i} className="site" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>{ch}</span> : <span key={i}>{ch}</span>))}
        </p>
        <p className="text-xs text-muted mt-2">Positions {n0(data.window_start)} to {n0(data.window_start + data.window.length - 1)}.</p>
      </section>
      <section className="card tbl-wrap">
        <h2 className="px-4 pt-4">Records at this position</h2>
        {data.records.length === 0 ? (
          <p className="p-4 text-muted">No phosphosite of this release is recorded at this position.</p>
        ) : (
          <table className="tbl">
            <thead><tr><th>Species</th><th>Residue</th><th>Tier</th><th className="num">Localisation prob.</th><th className="num">Data sets</th><th className="num">PSMs</th><th>Position check</th><th>Data sets (accessions)</th><th>Source</th><th>Licence</th></tr></thead>
            <tbody>
              {data.records.map((r, i) => (
                <tr key={i}>
                  <td className="italic wd">{r.species}</td><td>{r.residue}</td><td className="nw"><TierBadge tier={r.tier} /></td>
                  <td className="num">{f3(r.localisation_prob)}</td><td className="num">{n0(r.supporting_datasets)}</td><td className="num">{n0(r.psm_count)}</td>
                  <td>{CLASS_LABEL[r.verification_class] ?? r.verification_class}</td>
                  <td className="id min-w-[9rem] break-all">{r.dataset_ids}</td><td className="id nw">{r.source_build}</td><td className="nw">{r.source_licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
