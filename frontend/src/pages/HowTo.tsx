import { Link } from "react-router-dom";
import { PageTitle } from "../components/ui";

export default function HowTo() {
  return (
    <div className="space-y-5">
      <PageTitle title="How To Use" lead="A short guide to the pages, the columns and the position check." />
      <section className="card p-5 prose-p">
        <h2>Finding sites</h2>
        <ul>
          <li><strong><Link to="/search">Search</Link></strong>: type a UniProt accession (the first letters are enough). Add a site after the accession, for example <code>P38116 S136</code>, to see only proteins with that site. The Peptide tab lists the proteins whose sequence contains a peptide of at least six letters; isoleucine and leucine count as equal, as they do in mass spectrometry.</li>
          <li><strong><Link to="/browse">Browse</Link></strong>: counts per species and tier; click a count or use the filters to list sites. Lists show 50 sites per page.</li>
          <li><strong>Protein page</strong>: the sequence with the sites marked, and one row per site with its evidence, position check, source build and licence.</li>
          <li><strong>Site page</strong>: the 15 residues around a site and every record stored at that position.</li>
        </ul>
      </section>
      <section className="card p-5 prose-p">
        <h2>Columns</h2>
        <ul>
          <li><strong>Tier</strong> (four species): Gold, Silver or Bronze as published with the source build. Gold sites generally have more supporting data sets and spectra than Bronze sites; the numbers are in the columns <em>Data sets</em> and <em>PSMs</em>. For rice and <em>P. falciparum</em> the downloads also hold tiers derived with our own code (column <code>tier_derived</code>).</li>
          <li><strong>Localisation probability</strong> (human): the highest probability reported for the site across the 63 data sets. Human localisation probabilities are not controlled for false localisation rate.</li>
          <li><strong>Position check</strong>: <em>position confirmed</em> means the residue is at the stated position on the current UniProt sequence. <em>Fixable</em> means a corrected position was found (constant offset, or the sequence changed between releases). The stored position is the corrected one, and the column <code>position_moved</code> in the downloads says when it differs from the source.</li>
          <li><strong>Licence</strong>: the licence of the source of that record.</li>
        </ul>
      </section>
      <section className="card p-5 prose-p">
        <h2>The Site Checker</h2>
        <p>Give a list with the columns <code>accession</code>, <code>residue</code> and <code>position</code>. Add <code>peptide</code> (the site can be written in lower case, such as <code>DQPGALsASEVSK</code>, or given as <code>peptide_site</code>) to let the checker place a shifted site, and <code>source</code> to check records of one source together for a constant offset.</p>
        <ul>
          <li><strong>Correct</strong>: the stated residue is at the stated position (and the peptide, if given, matches there).</li>
          <li><strong>Fixable</strong>: the peptide occurs once in the current sequence at another position, and every such record of the protein in the same source is shifted by the same amount. The corrected position is returned.</li>
          <li><strong>Wrong</strong>: the record matches another isoform, or nothing explains it.</li>
          <li><strong>Not checkable</strong>: the accession is not in this release or the record is incomplete.</li>
        </ul>
        <p>Limits: the web checker uses no sequence history, so a site that was correct on an older sequence version is reported as wrong or as a shifted site, not as <em>sequence changed</em>. Without a peptide of at least seven residues a shifted position is detected only when the residue letter differs, and it is never corrected. Only the proteins of this release are known; an accession that is not in it is <em>not checkable</em>, even if it exists in UniProt. At most 2,000 rows are checked at a time.</p>
      </section>
      <section className="card p-5 prose-p">
        <h2>Using the data</h2>
        <p>The <Link to="/statistics">Statistics / Downloads</Link> page lists the tables with their sizes and SHA-256 hashes. The same data are served by a read-only JSON interface; its description is on the <code>/api/docs</code> page of the data service.</p>
      </section>
    </div>
  );
}
