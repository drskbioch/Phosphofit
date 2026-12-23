import { PageTitle } from "../components/ui";

const groups = [
  { title: "Sequences and proteins", items: [
    { name: "UniProt", url: "https://www.uniprot.org/", text: "Protein sequences and accessions used for every position in this site (release 2026_04)." },
    { name: "UniProt sequence versions (UniSave)", url: "https://rest.uniprot.org/unisave/", text: "Earlier versions of a protein entry; useful when a site list was made on an older release." },
  ] },
  { title: "Proteomics data", items: [
    { name: "PRIDE Archive", url: "https://www.ebi.ac.uk/pride/", text: "Public repository of the mass spectrometry data sets behind the sites." },
    { name: "ProteomeXchange", url: "https://www.proteomexchange.org/", text: "The consortium that links the proteomics repositories and assigns PXD accessions." },
    { name: "BioGRID", url: "https://thebiogrid.org/", text: "Curated interaction and post-translational modification records, used here to remove known sites from negative sets." },
  ] },
  { title: "Methods", items: [
    { name: "MMseqs2", url: "https://github.com/soedinglab/MMseqs2", text: "Sequence clustering used to keep similar proteins on one side of a train and test split." },
    { name: "ESM-2 protein language model", url: "https://github.com/facebookresearch/esm", text: "Source of the residue embeddings used by the models in the study." },
  ] },
];

export default function Links() {
  return (
    <div className="space-y-5">
      <PageTitle title="Useful Links" lead="Resources that this site builds on or that help with phosphosite data. Links lead to external sites that are not run by this project." />
      {groups.map((g) => (
        <section key={g.title} className="card p-5">
          <h2 className="mb-2">{g.title}</h2>
          <ul className="space-y-3">
            {g.items.map((i) => (
              <li key={i.url}>
                <a href={i.url} target="_blank" rel="noreferrer" className="font-semibold">{i.name}</a>
                <p className="text-sm text-muted">{i.text}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
