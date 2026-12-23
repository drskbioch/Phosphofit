import { contact, hasContact, ContactConfig } from "../config/contact";

/** Renders the contact details that are set. Renders nothing while no contact field is set. */
export function ContactBlock({ c = contact, heading = true }: { c?: ContactConfig; heading?: boolean }) {
  if (!hasContact(c)) return null;
  return (
    <address className="not-italic text-sm leading-relaxed">
      {heading && <h3 className="mb-1">Contact</h3>}
      {c.contactName && <div className="font-medium">{c.contactName}</div>}
      {c.role && <div>{c.role}</div>}
      {c.supervisor && <div>Supervised by {c.supervisor}</div>}
      {c.affiliation && <div>{c.affiliation}</div>}
      {c.address && <div>{c.address}</div>}
      {c.email && (
        <div>
          <a href={`mailto:${c.email}`}>{c.email}</a>
        </div>
      )}
      {c.phone && <div>{c.phone}</div>}
    </address>
  );
}
