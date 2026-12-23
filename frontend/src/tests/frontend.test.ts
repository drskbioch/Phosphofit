import { describe, expect, it } from "vitest";
import { parseSites } from "../lib/parseSites";
import { menu } from "../config/site";
import { contact, hasAnyContactRoute, hasContact } from "../config/contact";

describe("parseSites", () => {
  it("reads a tab separated list with header", () => {
    const p = parseSites("accession\tresidue\tposition\tpeptide\nP38116\tS\t136\tDQPGALsASEVSK\nQ00000\tT\t5\t");
    expect(p.message).toBeNull();
    expect(p.records).toEqual([
      { accession: "P38116", residue: "S", position: 136, peptide: "DQPGALsASEVSK" },
      { accession: "Q00000", residue: "T", position: 5 },
    ]);
  });
  it("reads a csv without header and counts skipped rows", () => {
    const p = parseSites("P38116,S,136\nbad row\nQ1,T,x");
    expect(p.records).toHaveLength(1);
    expect(p.skipped).toBe(2);
  });
  it("reports a missing column", () => {
    expect(parseSites("accession,position\nP1,2").message).toMatch(/residue/);
  });
  it("reports an empty list", () => {
    expect(parseSites("   \n ").message).toMatch(/Paste/);
  });
});

describe("contact configuration", () => {
  it("renders no contact block while every field is empty", () => {
    expect(hasContact({ ...contact, contactName: "", email: "", phone: "", supervisor: "" })).toBe(false);
    expect(hasAnyContactRoute({ ...contact, contactName: "", email: "", phone: "", supervisor: "", issueTrackerUrl: "" })).toBe(false);
  });
  it("shows a contact route as soon as one field is set", () => {
    expect(hasContact({ ...contact, email: "x@example.org" })).toBe(true);
    expect(hasAnyContactRoute({ ...contact, issueTrackerUrl: "https://example.org/issues" })).toBe(true);
  });
  it("ships without repository, issue tracker, citation and licence until the owner supplies them", () => {
    expect([contact.repositoryUrl, contact.issueTrackerUrl, contact.citation, contact.citationUrl, contact.codeLicence]).toEqual(["", "", "", "", ""]);
  });
  it("has no empty link in the footer, services or social lists", () => {
    for (const l of [...contact.services, ...contact.social]) {
      expect(l.url).toMatch(/^https:\/\//);
    }
  });
  it("uses the supplied status and domain", () => {
    expect(contact.status).toBe("In preparation");
    expect(contact.siteUrl).toBe("https://phosphofit.habdsk.org/");
  });
});

describe("menu", () => {
  it("lists the pages in the order of the lab sites, with the Site Checker after Browse", () => {
    expect(menu.map((m) => m.label)).toEqual(["Home", "Search", "Browse", "Site Checker", "How To Use", "Statistics / Downloads", "Useful Links", "Contact Us / FAQ"]);
  });
});

describe("example list as written into the text box", () => {
  it("is read back by the parser, with the peptide column, from aligned columns", () => {
    const text = "accession  residue  position  peptide\nP38116     S        136       DQPGALsASEVSK\nD6VTK4     S        310";
    const p = parseSites(text);
    expect(p.message).toBeNull();
    expect(p.records).toEqual([
      { accession: "P38116", residue: "S", position: 136, peptide: "DQPGALsASEVSK" },
      { accession: "D6VTK4", residue: "S", position: 310 },
    ]);
  });
});
