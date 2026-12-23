// News items of the side block. Written for this project; no dates are given because none is recorded in the project files.
export interface NewsItem {
  title: string;
  text: string;
  to?: string;
}

export const news: NewsItem[] = [
  { title: "Data release", text: "Phosphosites of four species and 63 human data sets, placed on UniProt release 2026_04, with the result of the position check on every site.", to: "/browse" },
  { title: "Site Checker", text: "Check the positions of your own site list against the current UniProt sequences and get corrected positions where they can be found.", to: "/checker" },
  { title: "Tool re-test", text: "Four published predictors compared with a reference model on human sites newer than their training: results and intervals on the Statistics page.", to: "/statistics" },
  { title: "Downloads", text: "Tables with the licence and source build of every row, with SHA-256 hashes.", to: "/statistics" },
];
