import { Link } from "react-router-dom";
import { site } from "../config/site";
import { contact } from "../config/contact";
import { get, Meta } from "../lib/api";
import { n0 } from "../lib/format";
import { PageTitle, useLoad } from "../components/ui";

const features = [
  { to: "/search", title: "Search", text: "Find a protein by UniProt accession, check a single site, or look up where a peptide occurs." },
  { to: "/browse", title: "Browse", text: "Walk through sites by species, evidence tier, residue and position check." },
  { to: "/checker", title: "Site Checker", text: "Paste a list of sites and see which positions are correct, fixable or wrong on the current UniProt sequence." },
  { to: "/statistics", title: "Statistics / Downloads", text: "Results of the study behind the tiers, with every number's source, and the data tables to download." },
];

export default function Home() {
  const { data: meta } = useLoad(() => get<Meta>("/api/meta"), []);
  return (
    <div className="space-y-5">
      <PageTitle title={`${site.name}: ${site.tagline.toLowerCase()}`} />
      <section className="plain">
        {contact.status && <p className="text-sm font-bold m-0" style={{ color: "var(--navy)" }}>Database Status: {contact.status}</p>}
        <p className="mt-2 leading-relaxed max-w-3xl">{site.description}</p>
        {meta && (
          <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Sites", n0(meta.sites)],
              ["Proteins with sequence", n0(meta.proteins_with_sequence)],
              ["Species", String(meta.species_counts.length)],
              ["UniProt release", meta.uniprot_release],
            ].map(([k, v]) => (
              <div key={k} className="fact">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/search" className="btn btn-primary">Search a protein</Link>
          <Link to="/checker" className="btn btn-ghost">Check a site list</Link>
          <Link to="/how-to-use" className="btn btn-ghost">How to use</Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="What you can do">
        {features.map((f) => (
          <Link key={f.to} to={f.to} className="tile p-4 no-underline" style={{ color: "var(--ink)" }}>
            <h2 className="mb-1" style={{ color: "var(--navy)", fontSize: "1.1rem" }}>{f.title}</h2>
            <p className="text-sm text-muted leading-relaxed">{f.text}</p>
          </Link>
        ))}
      </section>

      <section className="prose-p">
        <h2>What the data are</h2>
        <p>Each site is a serine, threonine or tyrosine reported as phosphorylated in public proteomics data. Before a site is shown, its position is checked against the current UniProt sequence of the protein, and the result of the check is stored with the site.</p>
        <ul>
          <li><strong>Four species with evidence tiers.</strong> Gold, Silver and Bronze sites come from the tier files of open phosphoproteomics builds; the tier reflects how many data sets and spectra support a site.</li>
          <li><strong>Human sites with localisation probability.</strong> Human sites come from 63 public data sets and carry the highest localisation probability and the date they first became public. They carry no tiers.</li>
          <li><strong>Licence on every row.</strong> Every record states its source build and licence (CC0, CC BY, CC BY 4.0 or MIT).</li>
        </ul>
        <p>The <Link to="/statistics">Statistics</Link> page shows what the study found: how well the tier predicts held-out sites, and how four published predictors compare with a reference model on human data.</p>
      </section>

      {contact.citation && (
        <section>
          <h2 className="mb-1">How to cite</h2>
          <p className="text-sm leading-relaxed">{contact.citation}{contact.citationUrl && <> <a href={contact.citationUrl} target="_blank" rel="noreferrer">Link</a></>}</p>
        </section>
      )}
    </div>
  );
}
