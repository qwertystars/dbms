import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { useAuth } from "~/client/auth";
import { FAMILY_SECTIONS } from "~/client/components/FamilyNav";
import { Avatar, Icon, type IconName } from "~/client/components/ui";
import { useSession } from "~/client/session";
import { useTheme } from "~/client/theme";

// The kinship glyph from public/brand/banyan-mark.svg, drawn with theme tokens so the
// same markup is the ink mark on Notebook and the chalk mark on Slate.
export function BanyanMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="14.5" cy="19" r="8.5" stroke="currentColor" strokeWidth="4" />
      <circle cx="49.5" cy="19" r="9.5" fill="currentColor" />
      <path d="M23 19H40M32 19V41" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="49" r="7.5" fill="var(--bn-pen)" />
    </svg>
  );
}

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="brand" aria-label="Banyan home">
      <BanyanMark />
      <span className="brand-name">banyan</span>
    </Link>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === "slate" ? "Switch to the light theme" : "Switch to the dark theme";
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={label} title={label}>
      <Icon name={theme === "slate" ? "sun" : "moon"} size={20} />
    </button>
  );
}

const MAIN_NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/app", label: "Home", icon: "home", end: true },
  { to: "/app/families", label: "Families", icon: "users" },
  { to: "/app/friends", label: "Friends", icon: "heart" },
  { to: "/app/account", label: "Account", icon: "user" },
];

function BottomNav({ familyId }: { familyId: string | undefined }) {
  const items = familyId
    ? FAMILY_SECTIONS.map((s) => ({
        to: `/app/families/${familyId}${s.path}`,
        label: s.short,
        icon: s.icon,
        end: s.path === "",
      }))
    : MAIN_NAV;
  return (
    <nav className="bottomnav" aria-label={familyId ? "Family sections" : "Main"}>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end}>
          <span className="bottomnav-icon">
            <Icon name={item.icon} size={22} />
          </span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppLayout() {
  const { me } = useAuth();
  const { signOut } = useSession();
  const familyMatch = useMatch("/app/families/:familyId/*");
  const familyId = familyMatch?.params.familyId;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="container topbar-inner">
          <Brand to="/app" />
          <nav className="mainnav" aria-label="Main">
            {MAIN_NAV.slice(0, 3).map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="topbar-user">
            {familyId && (
              <Link
                to="/app"
                className="icon-btn hide-desktop"
                aria-label="All families"
                title="Home"
              >
                <Icon name="grid" size={20} />
              </Link>
            )}
            <ThemeToggle />
            <Link to="/app/account" className="user-chip" aria-label="Your account">
              <Avatar name={me?.displayName} size="sm" />
              <span className="user-chip-name">{me?.displayName}</span>
            </Link>
            <button
              type="button"
              className="icon-btn"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="container page" tabIndex={-1}>
        <Outlet />
      </main>
      <BottomNav familyId={familyId} />
    </>
  );
}
