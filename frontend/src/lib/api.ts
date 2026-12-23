const BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, init);
  } catch {
    throw new ApiError(0, "The data service could not be reached. Try again in a moment.");
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail) && j.detail[0]?.msg) msg = String(j.detail[0].msg);
    } catch {
      /* keep the generic message */
    }
    throw new ApiError(res.status, msg);
  }
  return (await res.json()) as T;
}

export const get = <T>(path: string, params?: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  });
  const s = q.toString();
  return request<T>(path + (s ? "?" + s : ""));
};
export const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export interface SpeciesCount { species: string; species_code: string; sites: number; proteins: number }
export interface Meta { release: string; uniprot_release: string; sites: number; proteins_with_sequence: number; species_counts: SpeciesCount[] }
export interface SearchHit { accession: string; species: string; sites: number; first_position: number; length: number | null }
export interface SearchResult { query: string; total: number; results: SearchHit[] }
export interface PeptideHit { accession: string; species: string; length: number; start: number; end: number; sites: { residue: string; position: number; tier: string | null; localisation_prob: number | null }[] }
export interface SiteRow {
  species: string; accession?: string; residue: string; position: number; tier: string | null; tier_derived?: string | null; localisation_prob: number | null;
  supporting_datasets: number | null; psm_count?: number | null; min_flr?: number | null; verification_class: string; position_moved?: number;
  dataset_ids?: string | null; first_public?: string | null; uniprot_release?: string; source_build?: string; source_licence: string;
}
export interface BrowseResult { total: number; page: number; page_size: number; rows: (SiteRow & { accession: string })[] }
export interface BrowseSummary { rows: { species: string; species_code: string; tier: string; residue: string; sites: number }[] }
export interface Protein { accession: string; base: string; species: string; length: number; source: string; licence: string; sequence: string; sites: SiteRow[]; isoforms: string[] }
export interface SiteDetail { accession: string; position: number; residue_in_sequence: string; window: string; window_start: number; records: SiteRow[] }
export interface CheckRecord { accession: string; residue: string; position: number; peptide?: string; peptide_site?: number; source?: string }
export interface CheckResult { accession: string; residue: string; position: number | string; class: string; verdict: string; corrected_position: number | string; corrected_accession: string; evidence: string; context_used: boolean }
export interface CheckResponse { n: number; verdicts: Record<string, number>; classes: Record<string, number>; results: CheckResult[]; note: string }
export interface DownloadItem { name: string; bytes: number; sha256: string; rows: number | null; licence: string; description: string }
export interface StatBlock<T> { source: string; rows: T[] }
export interface Stats {
  sites_by_species_tier: StatBlock<{ species: string; tier: string; sites: number }>;
  sites_by_species: StatBlock<{ species: string; sites: number; proteins: number }>;
  verification_by_species: StatBlock<{ species: string; verification_class: string; sites: number }>;
  position_integrity: StatBlock<{ source: string; class: string; records: number; denominator: number; percent: number }>;
  label_confidence: StatBlock<{ species: string; estimate: number; lo95: number; hi95: number; decision: string; p_holm: number | null }>;
  tool_retest: StatBlock<{ tool: string; pool: string; tool_auprc: number; baseline_auprc: number; difference: number; lo95: number; hi95: number; positives: number | null }>;
  checker_acceptance: StatBlock<{ list: string; variant: string; n: number; classified_correctly: number; share_correct: number; ci95_lo: number; ci95_hi: number; flagged: number; share_flagged: number; fixed_at_true_position_any_class: number; share_fixed_any_class: number }>;
}
