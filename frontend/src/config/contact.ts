// Contact, lab and footer details of the site. Every field may be left empty: an empty field is not shown, and a block with no
// content at all is not rendered. Edit the values here; no other file holds them.
export interface Link {
  name: string;
  url: string;
}

export interface ContactConfig {
  lab: string;
  supervisor: string;
  contactName: string;
  role: string;
  affiliation: string;
  email: string;
  phone: string;
  address: string;
  designedBy: string;
  aims: string;
  social: Link[];
  services: Link[];
  repositoryUrl: string;
  issueTrackerUrl: string;
  citation: string;
  citationUrl: string;
  codeLicence: string;
  siteUrl: string;
  status: string;
}

export const contact: ContactConfig = {
  lab: "S Khan Lab",
  supervisor: "Dr. Shahid Ullah",
  contactName: "Dr. Shahid Ullah",
  role: "",
  affiliation: "",
  email: "drskbioch@gmail.com",
  phone: "+1 424 393 8809",
  address: "",
  designedBy: "2010 - 2026 Designed by Dr.Shahid Ullah & Team",
  aims:
    "The lab works to uncover the molecular mechanisms of proteins, to share its data openly so that others can build on them, and to put the results to use for the benefit of society.",
  social: [{ name: "Facebook", url: "https://www.facebook.com/skhan.lab.3/timeline" }],
  services: [
    { name: "AVPCD", url: "https://avpcd.habdsk.org/" },
    { name: "HADB", url: "https://hadb.habdsk.org" },
    { name: "MPDB", url: "https://www.mpdb.habdsk.org" },
    { name: "PTDB", url: "https://www.ptdb.habdsk.org" },
    { name: "BEDB", url: "https://www.pbed.habdsk.org" },
  ],
  repositoryUrl: "",
  issueTrackerUrl: "",
  citation: "",
  citationUrl: "",
  codeLicence: "",
  siteUrl: "https://phosphofit.habdsk.org/",
  status: "In preparation",
};

export const hasContact = (c: ContactConfig = contact) =>
  [c.contactName, c.role, c.affiliation, c.email, c.phone, c.address, c.supervisor].some((v) => v.trim() !== "");
export const hasAnyContactRoute = (c: ContactConfig = contact) => hasContact(c) || c.issueTrackerUrl.trim() !== "";
