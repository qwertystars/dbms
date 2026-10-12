import { useCallback, useEffect, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { Icon, RoleBadge, type IconName } from "~/client/components/ui";

export interface FamilyInfo {
  family: { id: string; name: string; description?: string | null };
  membership: { id: string; role: string; accountId: string };
}

/** Loads the family and the caller's membership; every family page needs both. */
export function useFamily(familyId: string | undefined) {
  const [data, setData] = useState<FamilyInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await api("GET", `/api/v1/families/${familyId}`);
    if (res.status === 200) setData(res.body);
    else setError(errorMessage(res, "This family could not be found."));
  }, [familyId]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  return { data, error, reload: load };
}

export const FAMILY_SECTIONS: { path: string; label: string; short: string; icon: IconName }[] = [
  { path: "", label: "Overview", short: "Family", icon: "home" },
  { path: "/people", label: "Who does what", short: "People", icon: "users" },
  { path: "/asks", label: "Asks", short: "Asks", icon: "ask" },
  { path: "/tree", label: "Tree", short: "Tree", icon: "tree" },
  { path: "/feed", label: "Feed", short: "Feed", icon: "message" },
];

function PenUnderline() {
  return (
    <svg
      className="pen-underline"
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M2 6.5C22 3.5 48 3 98 5.5" />
    </svg>
  );
}

export function familyInitial(name: string) {
  return Array.from(name.replace(/^the\s+/i, "").trim())[0]?.toUpperCase() ?? "B";
}

/** Shared header for every family page: crest, name, role and section tabs. */
export function FamilyHeader({
  familyId,
  family,
  role,
  actions,
  hideTabs = false,
}: {
  familyId: string;
  family: { name: string };
  role: string;
  actions?: ReactNode;
  hideTabs?: boolean;
}) {
  return (
    <div className="family-head">
      <div className="family-head-top">
        <span className="family-crest" aria-hidden="true">
          {familyInitial(family.name)}
        </span>
        <div className="family-head-title">
          <span className="eyebrow">Family space</span>
          <h1>{family.name}</h1>
        </div>
        <div className="row">
          <RoleBadge role={role} />
          {actions}
        </div>
      </div>
      {!hideTabs && (
        <nav className="family-tabs" aria-label="Family sections">
          {FAMILY_SECTIONS.map((section) => (
            <NavLink key={section.path} to={`/app/families/${familyId}${section.path}`} end>
              {({ isActive }) => (
                <>
                  <Icon name={section.icon} size={17} />
                  {section.label}
                  {isActive && <PenUnderline />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
