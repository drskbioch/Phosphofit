import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { menu, site } from "../config/site";
import { contact } from "../config/contact";
import { news } from "../config/news";
import Banner from "./Banner";
import { get, Meta } from "../lib/api";
import { n0 } from "../lib/format";

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  return (
    <header>
      <Banner />
      <button className="menu-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>Menu</button>
      <nav id="site-nav" className={"site-nav" + (open ? " open" : "")} aria-label="Main">
        {menu.map((m) => (
          <NavLink key={m.to} to={m.to} end={m.to === "/"}>{m.label}</NavLink>
        ))}
      </nav>
    </header>
  );
}

function SideBlock() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [q, setQ] = useState("");
  const nav = useNavigate();
  useEffect(() => {
    get<Meta>("/api/meta").then(setMeta).catch(() => setMeta(null));
  }, []);
  return (
    <aside className="sidebar" aria-label="Side panels">
      {contact.supervisor && (
        <section className="side-card">
          <h2>Supervised by</h2>
          <div className="side-body"><strong className="side-name">{contact.supervisor}</strong></div>
        </section>
      )}
      <section className="side-card">
        <h2>Our Services</h2>
        <div className="side-body">
          <p className="side-sub">Phyto Databases</p>
          <ul className="svc">
            <li><Link className="here" to="/">{site.name} <small>Current</small></Link></li>
            {contact.services.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></li>
            ))}
          </ul>
        </div>
      </section>
      <section className="side-card">
        <h2>Find a protein</h2>
        <form className="side-body" role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) nav(`/search?q=${encodeURIComponent(q.trim())}`); }}>
          <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="UniProt accession, e.g. P38116" aria-label="UniProt accession" />
          <button className="btn btn-primary w-full mt-2" type="submit">Search</button>
          <p className="text-sm mt-2 mb-0"><Link to="/checker">Site Checker</Link>: test the positions of your own site list</p>
        </form>
      </section>
      <section className="side-card" aria-label="News">
        <h2>News</h2>
        <div className="side-body"><ul className="side-news">
          {news.map((n) => (
            <li key={n.title}>
              <p className="t">{n.to ? <Link to={n.to}>{n.title}</Link> : n.title}</p>
              <p className="d">{n.text}</p>
            </li>
          ))}
        </ul></div>
      </section>
      <section className="side-card">
        <h2>Data at a glance</h2>
        <div className="side-body">
          {meta ? (
            <dl className="side-stats">
              <div><dt>Sites</dt><dd>{n0(meta.sites)}</dd></div>
              <div><dt>Proteins with sequence</dt><dd>{n0(meta.proteins_with_sequence)}</dd></div>
              <div><dt>UniProt release</dt><dd>{meta.uniprot_release}</dd></div>
            </dl>
          ) : (
            <p className="text-sm text-muted m-0">Counts are not available right now.</p>
          )}
        </div>
      </section>
    </aside>
  );
}

const SocialIcon = ({ name }: { name: string }) =>
  name === "Facebook" ? (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="#0a1a7a"><path d="M13.5 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-.9.3-1.6 1.7-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.4v3.3h2.8V22h3.3z" /></svg>
  ) : (
    <span aria-hidden className="text-xs font-bold">{name.slice(0, 2)}</span>
  );

function Footer() {
  const socials = contact.social.filter((s) => s.url.trim() !== "");
  return (
    <footer className="site-footer">
      <div>
        {contact.lab && (
          <p className="f-brand m-0" aria-label={contact.lab}>
            <span className="brand-r">S</span> <span className="brand-g">Khan</span> <span style={{ color: "var(--blue)", fontWeight: 700 }}>Lab</span>
          </p>
        )}
        <p><Link to="/">Home</Link></p>
        {contact.designedBy && <p>{contact.designedBy}</p>}
      </div>
      <div>
        <h3>Contact</h3>
        <ul className="f-list">
          {contact.email && <li><a href={`mailto:${contact.email}`}>{contact.email}</a></li>}
          {contact.phone && <li>{contact.phone}</li>}
          {contact.address && <li>{contact.address}</li>}
          <li><Link to="/contact">Contact Us / FAQ</Link></li>
          {contact.issueTrackerUrl && <li><a href={contact.issueTrackerUrl} target="_blank" rel="noopener noreferrer">Report a problem or ask a question</a></li>}
          {contact.repositoryUrl && <li><a href={contact.repositoryUrl} target="_blank" rel="noopener noreferrer">Source code</a></li>}
          {contact.codeLicence && <li>Code licence: {contact.codeLicence}</li>}
        </ul>
      </div>
      <div>
        {contact.aims && (
          <>
            <h3>Our Aims</h3>
            <p>{contact.aims}</p>
          </>
        )}
        {socials.length > 0 && (
          <ul className="flex gap-3 list-none p-0 mt-2" aria-label="Social links">
            {socials.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.name} className="f-social"><SocialIcon name={s.name} /></a></li>
            ))}
          </ul>
        )}
      </div>
      <p className="f-note">{site.name} · data licences CC0, CC BY, CC BY 4.0 and MIT, stated on every record</p>
    </footer>
  );
}

export default function Layout() {
  return (
    <div className="mx-auto w-full px-3.5 pt-3.5 pb-7" style={{ maxWidth: "1180px" }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:p-2 card">Skip to content</a>
      <Header />
      <div className="layout">
        <SideBlock />
        <main id="main" tabIndex={-1} className="panel"><div className="panel-body"><Outlet /></div></main>
      </div>
      <Footer />
    </div>
  );
}
