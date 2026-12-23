import { ReactNode, useEffect, useState } from "react";
import { ApiError } from "../lib/api";
import { cls } from "../lib/format";

/** Writes the site name with its coloured letters (first letter of each syllable); other text unchanged. */
export function Brand({ name = "Phosphofit" }: { name?: string }) {
  return (
    <>
      <span className="brand-r">{name.slice(0, 1)}</span>{name.slice(1, 4)}<span className="brand-g">{name.slice(4, 5)}</span>{name.slice(5, 7)}<span className="brand-p">{name.slice(7, 8)}</span>{name.slice(8)}
    </>
  );
}

export function withBrand(text: string): ReactNode {
  const i = text.indexOf("Phosphofit");
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}<Brand />{text.slice(i + "Phosphofit".length)}
    </>
  );
}

export function PageTitle({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <>
      <h1 className="panel-h1">{withBrand(title)}</h1>
      {lead && <p className="text-muted max-w-3xl leading-relaxed -mt-1">{lead}</p>}
    </>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "warn"; children: ReactNode }) {
  const color = kind === "error" ? "var(--bad)" : kind === "warn" ? "var(--warn)" : "var(--accent)";
  const label = kind === "error" ? "Problem" : kind === "warn" ? "Note" : "Information";
  return (
    <div role={kind === "error" ? "alert" : "note"} className="card px-4 py-3 text-sm" style={{ borderLeft: `4px solid ${color}` }}>
      <span className="font-semibold" style={{ color }}>{label}: </span>
      {children}
    </div>
  );
}

export function Loading({ what = "data" }: { what?: string }) {
  return <p className="text-muted text-sm" role="status">Loading {what}…</p>;
}

export function ErrorNote({ error }: { error: unknown }) {
  const msg = error instanceof ApiError || error instanceof Error ? error.message : "Something went wrong.";
  return <Notice kind="error">{msg}</Notice>;
}

/** run an async loader when deps change; returns data / error / loading */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    loader()
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, error, loading };
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center gap-2 mt-3 text-sm" aria-label="Pages">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="text-muted">Page {page.toLocaleString("en-US")} of {pages.toLocaleString("en-US")}</span>
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

const VERDICT_STYLE: Record<string, { sym: string; color: string; label: string }> = {
  correct: { sym: "\u2713", color: "var(--good)", label: "Correct" },
  fixable: { sym: "\u2192", color: "var(--warn)", label: "Fixable" },
  wrong: { sym: "\u2715", color: "var(--bad)", label: "Wrong" },
  not_checkable: { sym: "?", color: "var(--muted)", label: "Not checkable" },
};

export function VerdictBadge({ verdict }: { verdict: string }) {
  const v = VERDICT_STYLE[verdict] ?? { sym: "", color: "var(--muted)", label: verdict };
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-xs rounded-full px-2 py-0.5 whitespace-nowrap" style={{ color: v.color, border: `1px solid ${v.color}` }}>
      <span aria-hidden>{v.sym}</span>{v.label}
    </span>
  );
}

export function TierBadge({ tier }: { tier: string | null | undefined }) {
  if (!tier) return <span className="text-muted">none</span>;
  const c = tier === "Gold" ? "var(--tier-gold)" : tier === "Silver" ? "var(--tier-silver)" : "var(--tier-bronze)";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: c }} />
      {tier}
    </span>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cls("block text-sm", className)}>
      <span className="block mb-1 font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}
