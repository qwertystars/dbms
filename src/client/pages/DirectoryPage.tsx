import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import { PersonCard } from "~/client/components/PersonCard";
import {
  Alert,
  CardSkeletons,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  PageSkeleton,
  plural,
} from "~/client/components/ui";
import { WORK_FIELDS, fieldIcon, fieldLabel, type DirectoryPerson } from "~/client/network";

interface Facet {
  label: string;
  count: number;
}

interface Directory {
  people: DirectoryPerson[];
  total: number;
  facets: {
    fields: { field: string; count: number }[];
    cities: Facet[];
    organizations: Facet[];
    skills: Facet[];
    openToHelp: number;
  };
}

type GroupBy = "field" | "city" | "name";

const FILTER_KEYS = ["field", "city", "skill", "organization", "open"] as const;

function groupPeople(people: DirectoryPerson[], by: GroupBy) {
  if (by === "name") return [{ key: "all", label: "Everyone", people }];
  const groups = new Map<string, DirectoryPerson[]>();
  for (const person of people) {
    const key = by === "field" ? person.workField ?? "" : person.city?.trim() ?? "";
    groups.set(key, [...(groups.get(key) ?? []), person]);
  }
  const order =
    by === "field" ? new Map<string, number>(WORK_FIELDS.map((f, i) => [f.key, i])) : null;
  return [...groups.entries()]
    .sort(([a, pa], [b, pb]) => {
      if (!a) return 1;
      if (!b) return -1;
      if (order) return (order.get(a) ?? 99) - (order.get(b) ?? 99);
      return pb.length - pa.length || a.localeCompare(b);
    })
    .map(([key, list]) => ({
      key: key || "none",
      label: key
        ? by === "field"
          ? fieldLabel(key)
          : key
        : by === "field"
          ? "Field not added"
          : "City not added",
      people: list,
    }));
}

export function DirectoryPage() {
  const { familyId } = useParams<{ familyId: string }>();
  const family = useFamily(familyId);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const groupBy = (params.get("group") as GroupBy) || "field";

  const filters = useMemo(
    () => ({
      field: params.get("field") ?? "",
      city: params.get("city") ?? "",
      skill: params.get("skill") ?? "",
      organization: params.get("organization") ?? "",
      open: params.get("open") === "1",
    }),
    [params],
  );

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function toggle(key: (typeof FILTER_KEYS)[number], value: string) {
    setParam(key, params.get(key) === value ? null : value);
  }

  function clearFilters() {
    const next = new URLSearchParams();
    if (params.get("group")) next.set("group", params.get("group")!);
    setQuery("");
    setParams(next, { replace: true });
  }

  useEffect(() => {
    const handle = setTimeout(() => {
      if ((params.get("q") ?? "") !== query.trim()) setParam("q", query.trim() || null);
    }, 250);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const apiQuery = useMemo(() => {
    const q = new URLSearchParams();
    if (params.get("q")) q.set("q", params.get("q")!);
    if (filters.field) q.set("field", filters.field);
    if (filters.city) q.set("city", filters.city);
    if (filters.skill) q.set("skill", filters.skill);
    if (filters.organization) q.set("organization", filters.organization);
    if (filters.open) q.set("openToHelp", "true");
    return q.toString();
  }, [params, filters]);

  useEffect(() => {
    let cancelled = false;
    setFetching(true);
    api("GET", `/api/v1/families/${familyId}/directory${apiQuery ? `?${apiQuery}` : ""}`).then(
      (res) => {
        if (cancelled) return;
        setFetching(false);
        if (res.status === 200) {
          setDirectory(res.body);
          setLoadError(null);
        } else setLoadError(errorMessage(res, "Could not load the directory."));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [familyId, apiQuery]);

  if (family.error) {
    return (
      <ErrorState
        title="Could not open this family"
        message={family.error}
        onRetry={family.reload}
      />
    );
  }
  if (!family.data) return <PageSkeleton />;

  const role = family.data.membership.role;
  const activeCount =
    FILTER_KEYS.filter((k) => (k === "open" ? filters.open : filters[k])).length +
    (params.get("q") ? 1 : 0);
  const groups = directory ? groupPeople(directory.people, groupBy) : [];
  const facets = directory?.facets;

  const fieldChips = (facets?.fields ?? []).filter((f) => f.field);
  const cityChips = (facets?.cities ?? []).slice(0, 8);

  return (
    <>
      <FamilyHeader familyId={familyId!} family={family.data.family} role={role} />

      <div className="dir-layout">
        <aside className="dir-side" aria-label="Filters">
          <div className="facet">
            <h3>Availability</h3>
            <button
              type="button"
              className="facet-btn"
              aria-pressed={filters.open}
              onClick={() => setParam("open", filters.open ? null : "1")}
            >
              <span className="facet-icon">
                <Icon name="heart" size={15} />
              </span>
              Open to help
              <span className="chip-count">{facets?.openToHelp ?? ""}</span>
              {filters.open && (
                <span className="facet-check">
                  <Icon name="check" size={16} />
                </span>
              )}
            </button>
          </div>
          {fieldChips.length > 0 && (
            <FacetList
              title="Field of work"
              items={fieldChips.map((f) => ({
                value: f.field,
                label: fieldLabel(f.field),
                count: f.count,
                icon: fieldIcon(f.field),
              }))}
              active={filters.field}
              onToggle={(v) => toggle("field", v)}
            />
          )}
          {cityChips.length > 0 && (
            <FacetList
              title="City"
              items={cityChips.map((c) => ({
                value: c.label,
                label: c.label,
                count: c.count,
                icon: "pin",
              }))}
              active={filters.city}
              onToggle={(v) => toggle("city", v)}
            />
          )}
          {(facets?.organizations.length ?? 0) > 0 && (
            <FacetList
              title="Organisation"
              items={facets!.organizations.slice(0, 8).map((o) => ({
                value: o.label,
                label: o.label,
                count: o.count,
                icon: "building",
              }))}
              active={filters.organization}
              onToggle={(v) => toggle("organization", v)}
            />
          )}
          {(facets?.skills.length ?? 0) > 0 && (
            <div className="facet">
              <h3>Skills and help topics</h3>
              <div className="chip-row">
                {facets!.skills.slice(0, 14).map((s) => (
                  <Chip
                    key={s.label}
                    pressed={filters.skill.toLowerCase() === s.label.toLowerCase()}
                    onClick={() => toggle("skill", s.label)}
                  >
                    {s.label}
                  </Chip>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div>
          <div className="dir-toolbar">
            <label className="search-field">
              <span className="visually-hidden">Search people, skills, companies or cities</span>
              <Icon name="search" size={20} />
              <input
                className="input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try “visa”, “doctor in Chennai” or “Infosys”"
                autoComplete="off"
              />
            </label>
            <div className="chip-row chip-row-scroll dir-chips-mobile" aria-label="Quick filters">
              <Chip
                pressed={filters.open}
                onClick={() => setParam("open", filters.open ? null : "1")}
              >
                <Icon name="heart" size={15} />
                Open to help
              </Chip>
              {fieldChips.map((f) => (
                <Chip
                  key={f.field}
                  pressed={filters.field === f.field}
                  onClick={() => toggle("field", f.field)}
                  count={f.count}
                >
                  {fieldLabel(f.field)}
                </Chip>
              ))}
              {cityChips.map((c) => (
                <Chip
                  key={c.label}
                  pressed={filters.city === c.label}
                  onClick={() => toggle("city", c.label)}
                >
                  <Icon name="pin" size={14} />
                  {c.label}
                </Chip>
              ))}
            </div>
            <div className="dir-meta">
              <span aria-live="polite">
                {directory
                  ? activeCount > 0
                    ? `${plural(directory.people.length, "match", "matches")} of ${plural(directory.total, "relative")}`
                    : plural(directory.total, "living relative")
                  : "Loading…"}
                {activeCount > 0 && (
                  <>
                    {" · "}
                    <button type="button" className="link-btn" onClick={clearFilters}>
                      Clear filters
                    </button>
                  </>
                )}
              </span>
              <div className="segmented" role="group" aria-label="Group by">
                {(
                  [
                    ["field", "Field"],
                    ["city", "City"],
                    ["name", "A–Z"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={groupBy === value}
                    onClick={() => setParam("group", value === "field" ? null : value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadError && <Alert>{loadError}</Alert>}

          <div style={{ opacity: fetching && directory ? 0.6 : 1, transition: "opacity 120ms" }}>
            {!directory ? (
              <CardSkeletons count={6} label="Loading the directory" />
            ) : directory.total === 0 ? (
              <div className="card">
                <EmptyState
                  title="Start the family address book"
                  art="people"
                  action={
                    role !== "VIEWER" ? (
                      <Link className="btn btn-primary" to={`/app/families/${familyId}?add=1`}>
                        <Icon name="plus" size={18} />
                        Add a relative
                      </Link>
                    ) : null
                  }
                >
                  Add relatives with what they do, where they live and what they can help with, so
                  everyone knows who to ask.
                </EmptyState>
              </div>
            ) : directory.people.length === 0 ? (
              <div className="card">
                <EmptyState
                  title="No one matches yet"
                  art="search"
                  action={
                    <>
                      <button type="button" className="btn" onClick={clearFilters}>
                        Clear filters
                      </button>
                      <Link
                        className="btn btn-primary"
                        to={`/app/families/${familyId}/asks?new=${encodeURIComponent(params.get("q") ?? "")}`}
                      >
                        <Icon name="ask" size={18} />
                        Ask the family
                      </Link>
                    </>
                  }
                >
                  Someone may still know someone. Post an ask and the family will see it.
                </EmptyState>
              </div>
            ) : (
              groups.map((group) => (
                <section key={group.key} className="group" aria-labelledby={`g-${group.key}`}>
                  {groupBy !== "name" && (
                    <h2 className="group-title" id={`g-${group.key}`}>
                      {groupBy === "field" && group.key !== "none" && (
                        <span className="facet-icon">
                          <Icon name={fieldIcon(group.key)} size={15} />
                        </span>
                      )}
                      {groupBy === "city" && group.key !== "none" && (
                        <span className="facet-icon">
                          <Icon name="pin" size={15} />
                        </span>
                      )}
                      {group.label}
                      <span className="chip-count">{group.people.length}</span>
                    </h2>
                  )}
                  <div className="people-grid people-grid-wide">
                    {group.people.map((person, i) => (
                      <PersonCard key={person.id} familyId={familyId!} person={person} index={i} />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function FacetList({
  title,
  items,
  active,
  onToggle,
}: {
  title: string;
  items: {
    value: string;
    label: string;
    count: number;
    icon: Parameters<typeof Icon>[0]["name"];
  }[];
  active: string;
  onToggle: (value: string) => void;
}) {
  return (
    <div className="facet">
      <h3>{title}</h3>
      <ul className="facet-list">
        {items.map((item) => {
          const pressed = active.toLowerCase() === item.value.toLowerCase();
          return (
            <li key={item.value}>
              <button
                type="button"
                className="facet-btn"
                aria-pressed={pressed}
                onClick={() => onToggle(item.value)}
              >
                <span className="facet-icon">
                  <Icon name={item.icon} size={15} />
                </span>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{item.label}</span>
                <span className="chip-count">{item.count}</span>
                {pressed && (
                  <span className="facet-check">
                    <Icon name="check" size={16} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
