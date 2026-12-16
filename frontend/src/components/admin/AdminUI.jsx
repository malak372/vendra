import { activeLabel } from "./adminListData";

export function Icon({ name, className = "" }) {
  return <i className={`bi bi-${name} ${className}`} aria-hidden="true" />;
}

export function Avatar({ email, tone = "emerald" }) {
  const parts = (email || "").split("@")[0].match(/[\p{L}\p{N}]+/gu) ?? [];
  const initials = parts.length > 1
    ? `${Array.from(parts[0])[0]}${Array.from(parts[1])[0]}`
    : Array.from(parts[0] || "").slice(0, 2).join("");

  return <span className="va-admin-avatar" data-tone={tone} aria-hidden="true">{initials.toUpperCase() || <Icon name="person" />}</span>;
}

export function Badge({ children, tone = "neutral", icon, dot = false }) {
  return (
    <span className="va-admin-badge" data-tone={tone}>
      {icon && <Icon name={icon} />}
      {dot && <span className="va-admin-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function ActiveBadge({ value }) {
  const label = activeLabel(value);
  return <Badge tone={label === "Active" ? "emerald" : "neutral"} dot={label !== "Unavailable"}>{label}</Badge>;
}

export function RoleBadge({ role }) {
  if (role === "admin") return <Badge tone="violet" icon="shield-check">Administrator</Badge>;
  if (role === "merchant") return <Badge tone="emerald" icon="shop">Merchant</Badge>;
  if (role === "customer") return <Badge tone="blue" icon="person">Customer</Badge>;
  return <Badge>{role || "Unavailable"}</Badge>;
}

export function RecordCell({ title, detail, leading }) {
  return (
    <div className="va-admin-record">
      {leading}
      <div><strong>{title}</strong>{detail && <small>{detail}</small>}</div>
    </div>
  );
}

export function PageHeading({ id, title, description, children, featured = false }) {
  return (
    <header className={`va-admin-dashboard-heading${featured ? " va-admin-featured-heading" : ""}`}>
      <div><h1 id={id}>{title}</h1>{description && <p>{description}</p>}</div>
      {children}
    </header>
  );
}

export function Feedback({ title, message, icon = "exclamation-circle", error = false, children }) {
  return (
    <div className="va-admin-feedback">
      <span className="va-admin-feedback-icon"><Icon name={icon} /></span>
      <div role={error ? "alert" : "status"}>
        {title && <h2>{title}</h2>}
        {message && <p>{message}</p>}
      </div>
      {children}
    </div>
  );
}

export function TableSkeleton({ label, rows = 5, withHeader = false }) {
  return (
    <div className="va-admin-table-skeleton" role="status">
      <span className="va-admin-sr-only">{label}</span>
      <div className="va-admin-skeleton-grid" aria-hidden="true">
        {withHeader && <div className="va-admin-skeleton-row va-admin-skeleton-header"><span /><span /><span /><span /></div>}
        {Array.from({ length: rows }, (_, index) => (
          <div className="va-admin-skeleton-row" key={index}><span /><span /><span /><span /></div>
        ))}
      </div>
    </div>
  );
}
