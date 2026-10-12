import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { AskRow } from "~/client/components/AskCard";
import { CreateFamilyForm, FamilyCard, type FamilyListItem } from "~/client/components/families";
import {
  Alert,
  Card,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  plural,
  relativeDay,
  shortDate,
} from "~/client/components/ui";
import type { HelpRequest } from "~/client/network";

interface UpcomingEvent {
  familyId: string;
  familyName: string;
  personId: string;
  personName: string;
  type: "birthday" | "memorial";
  date: string;
  daysUntil: number;
  age: number | null;
}

const QUICK_SEARCHES: { label: string; params: Record<string, string> }[] = [
  { label: "Software", params: { field: "SOFTWARE" } },
  { label: "Doctors", params: { field: "MEDICINE" } },
  { label: "Law", params: { field: "LAW" } },
  { label: "Government", params: { field: "GOVERNMENT" } },
  { label: "Open to help", params: { open: "1" } },
];

export function DashboardPage() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [families, setFamilies] = useState<FamilyListItem[] | null>(null);
  const [asks, setAsks] = useState<HelpRequest[] | null>(null);
  const [events, setEvents] = useState<UpcomingEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<string>("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    api("GET", "/api/v1/families").then((res) => {
      if (res.status === 200) {
        const list: FamilyListItem[] = res.body.families ?? [];
        setFamilies(list);
        setTarget(list[0]?.family.id ?? "");
      } else {
        setFamilies([]);
        setError(errorMessage(res, "Could not load your families."));
      }
    });
    api("GET", "/api/v1/help-requests/open?limit=6").then((res) =>
      setAsks(res.status === 200 ? res.body.requests ?? [] : []),
    );
    api("GET", "/api/v1/events/upcoming?days=60").then((res) =>
      setEvents(res.status === 200 ? res.body.events ?? [] : []),
    );
  }, []);

  const firstName = (me?.displayName || "").split(" ")[0];

  function goToDirectory(params: Record<string, string>) {
    if (!target) return;
    const search = new URLSearchParams(params).toString();
    navigate(`/app/families/${target}/people${search ? `?${search}` : ""}`);
  }

  function search(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    goToDirectory(query.trim() ? { q: query.trim() } : {});
  }

  const hasFamilies = (families?.length ?? 0) > 0;

  return (
    <>
      <section className="welcome">
        <span className="eyebrow">Every branch has roots.</span>
        <h1>{firstName ? `Who can help, ${firstName}?` : "Who does what in your family?"}</h1>
        <p>
          Search the family for a skill, a city or a workplace — a referral, a doctor, a visa
          question. Then just ask.
        </p>
        {hasFamilies ? (
          <>
            <form className="stack-sm" onSubmit={search}>
              <label className="search-field">
                <span className="visually-hidden">Search your family</span>
                <Icon name="search" size={20} />
                <input
                  className="input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Try “doctor in Chennai”, “Infosys” or “visa”"
                  autoComplete="off"
                />
                <button type="submit" className="icon-btn" aria-label="Search">
                  <Icon name="chevronRight" size={20} />
                </button>
              </label>
              {(families?.length ?? 0) > 1 && (
                <label className="row" style={{ gap: 8, fontSize: "0.875rem" }}>
                  <span>Search in</span>
                  <select
                    className="select select-sm"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    style={{ width: "auto" }}
                  >
                    {families!.map((item) => (
                      <option key={item.family.id} value={item.family.id}>
                        {item.family.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </form>
            <div className="welcome-suggest">
              {QUICK_SEARCHES.map((item) => (
                <button key={item.label} type="button" onClick={() => goToDirectory(item.params)}>
                  {item.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="row">
            <Link className="btn btn-lg" to="/app/families">
              <Icon name="plus" size={18} />
              Create your family space
            </Link>
          </div>
        )}
      </section>

      {error && (
        <div style={{ marginBottom: 24 }}>
          <Alert onClose={() => setError(null)}>{error}</Alert>
        </div>
      )}

      <div className="dash-grid">
        <div className="stack">
          <section aria-labelledby="asks-title">
            <div className="section-title">
              <h2 id="asks-title">Open asks</h2>
              {target && <Link to={`/app/families/${target}/asks`}>All asks</Link>}
            </div>
            <div className="card card-pad">
              {asks === null ? (
                <Loading label="Loading asks…" />
              ) : asks.length === 0 ? (
                <EmptyState
                  art="ask"
                  title="Nobody needs a hand right now"
                  action={
                    target ? (
                      <Link className="btn btn-primary" to={`/app/families/${target}/asks?new=`}>
                        <Icon name="ask" size={18} />
                        Ask the family
                      </Link>
                    ) : null
                  }
                >
                  When you need a referral, a recommendation or help with paperwork, ask here and
                  the family will see it.
                </EmptyState>
              ) : (
                <div>
                  {asks.map((ask) => (
                    <AskRow key={ask.id} ask={ask} />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="families-title">
            <div className="section-title">
              <h2 id="families-title">Your families</h2>
              <Link to="/app/families">Manage</Link>
            </div>
            {families === null ? (
              <div className="stack-sm">
                <Skeleton height={84} />
                <Skeleton height={84} />
              </div>
            ) : families.length === 0 ? (
              <div className="card">
                <EmptyState art="tree" title="No families yet">
                  Create a family space, or open an invitation link from a relative.
                </EmptyState>
              </div>
            ) : (
              <div className="stack-sm">
                {families.map((item, i) => (
                  <FamilyCard key={item.family.id} item={item} index={i} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          {hasFamilies && (
            <div className="stat-row">
              <div className="stat">
                <span className="stat-value">{families!.length}</span>
                <span className="stat-label">{families!.length === 1 ? "Family" : "Families"}</span>
              </div>
              <Link className="stat" to={target ? `/app/families/${target}/asks` : "/app"}>
                <span className="stat-value">{asks?.length ?? "—"}</span>
                <span className="stat-label">Open asks</span>
              </Link>
              <div className="stat">
                <span className="stat-value">{events?.length ?? "—"}</span>
                <span className="stat-label">Dates ahead</span>
              </div>
            </div>
          )}

          <Card title="Coming up" description="Birthdays and remembrances, 60 days ahead.">
            {events === null ? (
              <Loading label="Loading dates…" />
            ) : events.length === 0 ? (
              <p className="muted small">
                Add birthdays to the family tree and they will appear here.
              </p>
            ) : (
              <>
                <ul className="event-list">
                  {events.slice(0, 6).map((event) => (
                    <li key={`${event.personId}-${event.type}`} className="event">
                      <span className={`event-icon event-${event.type}`}>
                        <Icon name={event.type === "birthday" ? "cake" : "ring"} size={18} />
                      </span>
                      <div className="event-main">
                        <Link
                          className="event-name"
                          to={`/app/families/${event.familyId}/people/${event.personId}`}
                        >
                          {event.personName}
                        </Link>
                        <span className="event-meta">
                          {event.type === "birthday"
                            ? event.age
                              ? `Turns ${event.age} · ${event.familyName}`
                              : `Birthday · ${event.familyName}`
                            : event.age
                              ? `${event.age} years · ${event.familyName}`
                              : `Remembrance · ${event.familyName}`}
                        </span>
                      </div>
                      <div className="event-when">
                        <span className="event-relative">{relativeDay(event.daysUntil)}</span>
                        <span className="event-date">{shortDate(event.date)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
                {events.length > 6 && (
                  <p className="muted tiny" style={{ marginTop: 10 }}>
                    {plural(events.length - 6, "more date")} in the next 60 days.
                  </p>
                )}
              </>
            )}
          </Card>

          <Card title="Start a family space" description="You will be its creator.">
            <CreateFamilyForm onError={setError} />
          </Card>

          <Card title="Joining a family">
            <p className="muted small">
              A family creator can send you an invitation link. Open it while signed in and you will
              be added straight away. Family data is private: friendship never grants access.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
