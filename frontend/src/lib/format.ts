export const n0 = (v: number | null | undefined) => (v === null || v === undefined ? "" : v.toLocaleString("en-US"));
export const f3 = (v: number | null | undefined) => (v === null || v === undefined ? "\u2013" : v.toFixed(3));
export const f4 = (v: number | null | undefined) => (v === null || v === undefined ? "" : v.toFixed(4));
export const signed = (v: number, d = 3) => (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(d);
export const bytes = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : b >= 1024 ? (b / 1024).toFixed(1) + " KB" : b + " B");
export const cls = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export const SPECIES_ITEMS: { code: string; label: string }[] = [
  { code: "yeast", label: "Saccharomyces cerevisiae" },
  { code: "tg", label: "Toxoplasma gondii" },
  { code: "rice", label: "Oryza sativa" },
  { code: "pf", label: "Plasmodium falciparum" },
  { code: "human", label: "Homo sapiens" },
];

export const CLASS_LABEL: Record<string, string> = {
  verified: "Position confirmed",
  constant_offset: "Fixable: constant offset",
  sequence_changed_fixable: "Fixable: sequence changed",
  sequence_changed_not_fixable: "Wrong: sequence changed",
  isoform: "Wrong: other isoform",
  unexplained: "Wrong: unexplained",
  not_in_reference: "Not checkable",
};
