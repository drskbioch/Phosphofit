// Name and wording of the site. Change here; nothing else in the code carries the name.
export const site = {
  name: "Phosphofit",
  tagline: "Phosphosites with checked positions and evidence tiers",
  description:
    "Phosphofit collects phosphosites from open proteomics builds for four species (Saccharomyces cerevisiae, Toxoplasma gondii, Oryza sativa, Plasmodium falciparum) and human data sets, places every site on the current UniProt sequence, and reports how well the evidence tier of a site predicts held-out sites.",
};

export const menu = [
  { to: "/", label: "Home" },
  { to: "/search", label: "Search" },
  { to: "/browse", label: "Browse" },
  { to: "/checker", label: "Site Checker" },
  { to: "/how-to-use", label: "How To Use" },
  { to: "/statistics", label: "Statistics / Downloads" },
  { to: "/links", label: "Useful Links" },
  { to: "/contact", label: "Contact Us / FAQ" },
];
