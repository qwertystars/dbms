import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { mediaUrl } from "~/client/api";

// Shared primitives. Every class used here is defined in src/client/styles.css
// and documented in DESIGN.md.

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Skeleton({
  width = "100%",
  height = 12,
  circle = false,
}: {
  width?: number | string;
  height?: number | string;
  circle?: boolean;
}) {
  return (
    <span
      className={`skeleton${circle ? " skeleton-circle" : ""}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

/** Placeholder cards shown while a list loads, shaped like the real cards. */
export function CardSkeletons({
  count = 4,
  label = "Loading",
}: {
  count?: number;
  label?: string;
}) {
  return (
    <div className="people-grid" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="person-card" aria-hidden="true">
          <div className="person-card-head">
            <Skeleton width={44} height={44} circle />
            <div className="stack-xs" style={{ flex: 1 }}>
              <Skeleton width="60%" height={14} />
              <Skeleton width="85%" />
            </div>
          </div>
          <Skeleton width="40%" />
          <div className="row">
            <Skeleton width={64} height={22} />
            <Skeleton width={80} height={22} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Loading">
      <div className="row" style={{ gap: 12 }}>
        <Skeleton width={48} height={48} />
        <div className="stack-xs" style={{ flex: 1 }}>
          <Skeleton width={90} />
          <Skeleton width="40%" height={22} />
        </div>
      </div>
      <Skeleton height={44} />
      <CardSkeletons count={4} />
    </div>
  );
}

export function Alert({
  kind = "error",
  children,
  onClose,
}: {
  kind?: "error" | "success" | "info";
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className={`alert alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon name={kind === "error" ? "alert" : kind === "success" ? "check" : "info"} size={18} />
      <div>{children}</div>
      {onClose && (
        <button type="button" className="alert-close" onClick={onClose} aria-label="Dismiss">
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}

/** A single-weight ink drawing with one red-pen mark (brand spec §3.7). */
function EmptyArt({ kind }: { kind: "people" | "ask" | "tree" | "feed" | "search" }) {
  const ink = {
    stroke: "currentColor",
    strokeWidth: 2,
    fill: "none",
    strokeLinecap: "round",
  } as const;
  const pen = {
    stroke: "var(--pen)",
    strokeWidth: 2.4,
    fill: "none",
    strokeLinecap: "round",
  } as const;
  return (
    <svg className="empty-art" viewBox="0 0 96 72" aria-hidden="true">
      {kind === "tree" && (
        <>
          <circle cx="30" cy="16" r="7" {...ink} />
          <circle cx="66" cy="16" r="7" fill="currentColor" />
          <path d="M37 16h22M48 16v20M48 36H26v14M48 36h22v14" {...ink} />
          <circle cx="26" cy="56" r="6" {...ink} />
          <circle cx="70" cy="56" r="6" {...ink} />
          <circle cx="48" cy="56" r="6" {...pen} strokeDasharray="3 4" />
        </>
      )}
      {kind === "people" && (
        <>
          <circle cx="32" cy="26" r="9" {...ink} />
          <path d="M16 58c1.5-10 8-16 16-16s14.5 6 16 16" {...ink} />
          <circle cx="64" cy="24" r="8" {...ink} />
          <path d="M52 44c3-3 7-4 12-4 8 0 13.5 6 15 16" {...ink} />
          <path d="M70 10c6 2 9 7 8 13" {...pen} />
        </>
      )}
      {kind === "ask" && (
        <>
          <path
            d="M14 14h52a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H36l-12 10V48h-10a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z"
            {...ink}
          />
          <path d="M34 26a6 6 0 1 1 8 5.6c-1.4.6-2 1.6-2 3V36" {...ink} />
          <path d="M40 41.5v.5" {...ink} />
          <path d="M76 30c6 0 10 4 10 9s-4 9-10 9" {...pen} />
        </>
      )}
      {kind === "feed" && (
        <>
          <rect x="14" y="10" width="68" height="52" rx="8" {...ink} />
          <path d="M24 24h30M24 34h48M24 44h40" {...ink} />
          <path d="M60 20c6-6 14-4 16 2" {...pen} />
        </>
      )}
      {kind === "search" && (
        <>
          <circle cx="42" cy="32" r="16" {...ink} />
          <path d="M54 44l14 14" {...ink} />
          <path d="M22 18c4-8 14-12 22-10" {...pen} />
        </>
      )}
    </svg>
  );
}

export function EmptyState({
  title,
  children,
  art = "people",
  action,
}: {
  title: string;
  children?: ReactNode;
  art?: "people" | "ask" | "tree" | "feed" | "search";
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <EmptyArt kind={art} />
      <p className="empty-title">{title}</p>
      {children && <p>{children}</p>}
      {action && <div className="row">{action}</div>}
    </div>
  );
}

/** Full-page error used when a route's primary data cannot be loaded. */
export function ErrorState({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card">
      <div className="empty">
        <EmptyArt kind="search" />
        <p className="empty-title">{title}</p>
        <p>{message}</p>
        <div className="row">
          {onRetry && (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              Try again
            </button>
          )}
          <a className="btn" href="/app">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  flush = false,
  className = "",
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-header">
          <div>
            <h2 style={{ fontSize: "1.0625rem" }}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {flush ? (
        <div style={{ paddingTop: title ? 8 : 0 }}>{children}</div>
      ) : (
        <div className="card-body">{children}</div>
      )}
    </section>
  );
}

export function Field({
  label,
  optional,
  hint,
  className,
  children,
}: {
  label: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field ${className ?? ""}`}>
      <span className="field-label">
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

const ROLE_LABELS: Record<string, string> = {
  CREATOR: "Creator",
  EDITOR: "Editor",
  VIEWER: "Viewer",
};

export function RoleBadge({ role }: { role: string }) {
  return <span className={`badge badge-${role.toLowerCase()}`}>{ROLE_LABELS[role] ?? role}</span>;
}

export function OpenToHelpBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className="badge badge-open" title="Happy to be asked for help">
      <Icon name="heart" size={14} />
      {compact ? "Open" : "Open to help"}
    </span>
  );
}

export function Chip({
  pressed,
  onClick,
  children,
  count,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
      {count !== undefined && <span className="chip-count">{count}</span>}
    </button>
  );
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "")
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] ?? "" : "";
  return (first + last).toUpperCase();
}

function tone(name: string | null | undefined) {
  let hash = 0;
  for (const ch of name ?? "") hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  return Math.abs(hash) % 6;
}

export function Avatar({
  name,
  size = "md",
  mediaId,
  deceased = false,
}: {
  name: string | null | undefined;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  mediaId?: string | null;
  deceased?: boolean;
}) {
  const classes = ["avatar", `avatar-tone-${tone(name)}`];
  if (size !== "md") classes.push(`avatar-${size}`);
  // Someone who has died gets a pencil ring and nothing more (brand spec §3.7).
  if (deceased) classes.push("avatar-deceased");
  return (
    <span className={classes.join(" ")} aria-hidden="true">
      {mediaId ? <img src={mediaUrl(mediaId)} alt="" loading="lazy" /> : initials(name)}
    </span>
  );
}

export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      // The Clipboard API needs a secure context; fall back to a selection copy.
      inputRef.current?.select();
      ok = document.execCommand?.("copy") ?? false;
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } else {
      inputRef.current?.select();
    }
  }
  return (
    <div className="copy-box">
      <input
        ref={inputRef}
        className="input"
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="button" className="btn" onClick={() => void copy()}>
        <Icon name={copied ? "check" : "copy"} size={16} />
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Tracks an in-flight async action so buttons can show a pending state. */
export function useBusy(): [boolean, <T>(fn: () => Promise<T>) => Promise<T | undefined>] {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>) => {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }, []);
  return [busy, run];
}

/** Staggered arrival for list items; capped so long lists don't wait. */
export function revealStyle(index: number): CSSProperties {
  return { ["--i" as string]: index } as CSSProperties;
}

/** Formats an ISO date (YYYY-MM-DD) without timezone shifts. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function lifeSpan(person: { dateOfBirth?: string | null; dateOfDeath?: string | null }) {
  const born = person.dateOfBirth?.slice(0, 4);
  const died = person.dateOfDeath?.slice(0, 4);
  if (born && died) return `${born} – ${died}`;
  if (born) return `b. ${born}`;
  if (died) return `d. ${died}`;
  return "";
}

export function timeAgo(value: string | number | Date): string {
  const date = new Date(value);
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/** "Today", "Tomorrow", "In 3 days", "In 2 weeks" for a day offset. */
export function relativeDay(daysUntil: number): string {
  if (daysUntil <= 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  if (daysUntil < 7) return `In ${daysUntil} days`;
  if (daysUntil < 14) return "In 1 week";
  if (daysUntil < 60) return `In ${Math.round(daysUntil / 7)} weeks`;
  return `In ${Math.round(daysUntil / 30)} months`;
}

/** Short "7 Sep" label for an ISO date string without timezone shifts. */
export function shortDate(value: string | null | undefined): string {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function capitalize(value: string | null | undefined): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

// Stroke icons in the Lucide style: 24px grid, 1.75px round strokes.
const iconPaths = {
  tree: (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <circle cx="6" cy="19" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M12 7.5V12M12 12H6v4.5M12 12h6v4.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2c2.1.7 3.5 2.8 3.5 5.8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6" />
    </>
  ),
  message: <path d="M4 5h16v11H9l-5 4z" />,
  ask: (
    <>
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M10 8.6a2 2 0 1 1 2.8 1.8c-.5.2-.8.7-.8 1.2v.4M12 13.8v.2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  cake: (
    <>
      <path d="M4.5 12.5h15V20h-15z" />
      <path d="M4.5 16c1.6 1.1 2.7 1.1 4.3 0s2.6-1.1 4.2 0 2.7 1.1 4.3 0" />
      <path d="M12 12.5V8.5" />
      <circle cx="12" cy="6.2" r="1.3" />
    </>
  ),
  // Remembrance: a plain pencil ring, never a religious symbol (brand spec §3.7).
  ring: <circle cx="12" cy="12" r="6.5" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4l10-10-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V5h6v2M6.5 7l1 13h9l1-13" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17" />
    </>
  ),
  building: <path d="M5 20.5v-16h9v16M14 9.5h5v11M3 20.5h18M8 8h3M8 11.5h3M8 15h3" />,
  cap: (
    <>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
      <path d="M6.5 11v4.5c1.6 1.3 3.5 2 5.5 2s3.9-.7 5.5-2V11M21.5 9v5" />
    </>
  ),
  heart: (
    <path d="M12 20s-7.5-4.5-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.5 12 20 12 20z" />
  ),
  phone: (
    <path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z" />
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  home: <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
  logout: (
    <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10" />
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  send: <path d="M4.5 12 20 4.5 15 20l-3-6.5z M12 13.5l8-9" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5M12 16v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.2" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.5M4.5 12h.5M4.5 18h.5" />,
  link: (
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  ),
  code: <path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4M13.5 5l-3 14" />,
  cog: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M6 18l1.8-1.8M16.2 7.8 18 6" />
    </>
  ),
  medical: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z" />,
  scale: <path d="M12 4v16M7.5 20h9M5 8h14M5 8 2.5 14a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z" />,
  landmark: <path d="M3.5 9.5 12 4.5l8.5 5M5.5 10v8M10 10v8M14 10v8M18.5 10v8M3.5 20.5h17" />,
  rupee: <path d="M7 5h10M7 9h10M7 5c4.5 0 6 1.7 6 4s-1.5 4-6 4l7 6" />,
  brush: <path d="M14.5 4.5l5 5-8 8-5-5zM6.5 12.5 4 20l7.5-2.5" />,
  flask: (
    <path d="M9.5 4h5M10 4v5.5L5 18.5A1.5 1.5 0 0 0 6.3 20.5h11.4a1.5 1.5 0 0 0 1.3-2L14 9.5V4M7.5 15h9" />
  ),
  sprout: (
    <path d="M12 20v-8M12 12c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6zM12 14.5c0-3 2.2-5.5 6.5-5.5 0 3-2.2 5.5-6.5 5.5z" />
  ),
  shield: <path d="M12 3.5 19 6v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z" />,
  cup: (
    <path d="M5 8.5h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11 3.5v2" />
  ),
  book: (
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof iconPaths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths[name]}
    </svg>
  );
}
