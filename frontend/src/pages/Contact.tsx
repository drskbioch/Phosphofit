import { contact, hasAnyContactRoute, hasContact } from "../config/contact";
import { ContactBlock } from "../components/ContactBlock";
import { PageTitle } from "../components/ui";
import { useState } from "react";

/** Contact form without a server: it opens the visitor's mail program with the message filled in. */
function MailForm({ to }: { to: string }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [subject, setSubject] = useState("");
  const [msg, setMsg] = useState("");
  const href = `mailto:${to}?subject=${encodeURIComponent(subject || "Question about the site")}&body=${encodeURIComponent(`${msg}\n\n${name}${from ? ` (${from})` : ""}`)}`;
  return (
    <form className="mt-4 grid gap-3 max-w-xl" onSubmit={(e) => { e.preventDefault(); window.location.href = href; }} aria-label="Write a message">
      <p className="text-sm text-muted">The form opens your mail program with the message ready to send; nothing is sent from this page.</p>
      <label className="text-sm font-medium">Your name<input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
      <label className="text-sm font-medium">Your e-mail address<input className="field mt-1" type="email" value={from} onChange={(e) => setFrom(e.target.value)} autoComplete="email" /></label>
      <label className="text-sm font-medium">Subject<input className="field mt-1" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
      <label className="text-sm font-medium">Message<textarea className="field mt-1" rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} required /></label>
      <button className="btn btn-primary w-fit" type="submit">Write the e-mail</button>
    </form>
  );
}

const faq: { q: string; a: string }[] = [
  { q: "What is in the data?", a: "Phosphosites reported in open proteomics builds for Saccharomyces cerevisiae, Toxoplasma gondii, Oryza sativa and Plasmodium falciparum (with evidence tiers), and sites from 63 public human data sets (with localisation probability). Every site is placed on the current UniProt sequence (release 2026_04) and carries the result of the position check." },
  { q: "What do Gold, Silver and Bronze mean?", a: "They are the tiers published with the source builds; they describe how strongly a site is supported by the data sets and spectra behind it. The study behind this site tested whether the tier also predicts held-out sites; the results are on the Statistics page." },
  { q: "Why are some positions different from the source?", a: "Sources can refer to an older protein sequence or to another isoform. When a corrected position could be found it is stored, and the downloads mark records whose position moved. Records that could not be explained are kept with the class unexplained." },
  { q: "Can I use the Site Checker without sending my list to a server?", a: "The web checker sends the list to the data service, which does not store it. For private lists the same rules are available as a command-line program that runs offline." },
  { q: "Does the Site Checker know about older UniProt releases?", a: "Not on the web: it checks against the current sequences of this release only. The command-line program can use a folder of earlier sequence versions, and then also recognises sites that were correct on an older sequence." },
  { q: "Which licences apply?", a: "Each record carries the licence of its source (CC0, CC BY, CC BY 4.0 or MIT). Sequences come from UniProt (CC BY 4.0). The licence column and the licence notice in the downloads state this for every table." },
  { q: "Is there an interface for programs?", a: "Yes. The data service answers search, browse, protein, site, check, statistics and download-list requests as JSON; its description is on the /api/docs page of the data service." },
  { q: "Why is tyrosine treated differently in the study?", a: "Tyrosine sites are too few in the tier files for the comparisons between tiers, so the study reports serine and threonine only. Tyrosine sites are still listed in the data." },
  { q: "Is the study preregistered?", a: "No. The analysis plan was fixed and checksummed locally before models were trained on real labels, but it was not registered in a public registry." },
];

export default function Contact() {
  return (
    <div className="space-y-5">
      <PageTitle title="Contact Us / FAQ" lead="Answers to common questions about the data, the position check and the licences." />
      <section className="card p-5" aria-label="Frequently asked questions">
        <h2 className="mb-3">Frequently asked questions</h2>
        <div className="divide-y" style={{ borderColor: "var(--line)" }}>
          {faq.map((f) => (
            <details key={f.q} className="py-3 group">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      {hasAnyContactRoute() && (
        <section className="card p-5" aria-label="Contact">
          <h2 className="mb-2">Contact</h2>
          {contact.contactName && <p className="mb-3">For further queries contact <strong>{contact.contactName}</strong>.</p>}
          {hasContact() && <ContactBlock heading={false} />}
          {contact.email && <MailForm to={contact.email} />}
          {contact.issueTrackerUrl && <p className="mt-2 text-sm"><a href={contact.issueTrackerUrl} target="_blank" rel="noreferrer">Report a problem or ask a question in the project issue tracker</a></p>}
        </section>
      )}
    </div>
  );
}
