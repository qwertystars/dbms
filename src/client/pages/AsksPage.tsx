import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { AskCard } from "~/client/components/AskCard";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import {
  Alert,
  Avatar,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  PageSkeleton,
  Skeleton,
  useBusy,
} from "~/client/components/ui";
import { WORK_FIELDS, type HelpRequest } from "~/client/network";

type Status = "open" | "resolved" | "all";

export function AskComposer({
  familyId,
  initialTitle = "",
  startOpen = false,
}: {
  familyId: string;
  initialTitle?: string;
  startOpen?: boolean;
}) {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(startOpen);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open]);

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim() || null;
    const res = await run(() =>
      api("POST", `/api/v1/families/${familyId}/help-requests`, {
        title: text("title"),
        details: text("details"),
        workField: text("workField"),
        skill: text("skill"),
        city: text("city"),
      }),
    );
    if (!res || res.status !== 201) {
      setError(
        res ? errorMessage(res, "Couldn't post your ask. Check the title and try again.") : null,
      );
      return;
    }
    navigate(`/app/families/${familyId}/asks/${res.body.request.id}`);
  }

  if (!open) {
    return (
      <button
        type="button"
        className="card card-link ask-prompt"
        style={{ width: "100%", textAlign: "left", cursor: "pointer" }}
        onClick={() => setOpen(true)}
      >
        <Avatar name={me?.displayName} />
        <span className="ask-prompt-fake">What do you need help with?</span>
        <span className="btn btn-primary hide-phone">
          <Icon name="plus" size={18} />
          New ask
        </span>
      </button>
    );
  }

  return (
    <form className="card card-pad form fade-in" onSubmit={submit} aria-label="New ask">
      <div className="row-between">
        <h2>Ask the family</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close"
          onClick={() => setOpen(false)}
        >
          <Icon name="x" size={20} />
        </button>
      </div>
      {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
      <Field label="What do you need?" hint="One line, like “Need a referral at Infosys”.">
        <input
          ref={titleRef}
          className="input"
          name="title"
          required
          minLength={3}
          maxLength={140}
          defaultValue={initialTitle}
          placeholder="Anyone know a good orthopaedic surgeon in Chennai?"
        />
      </Field>
      <Field label="More detail" optional>
        <textarea
          className="textarea"
          name="details"
          maxLength={2000}
          rows={3}
          placeholder="Timelines, what you've tried, how people can reach you…"
        />
      </Field>
      <div
        className="form-grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}
      >
        <Field label="Field" optional>
          <select className="select" name="workField" defaultValue="">
            <option value="">Any field</option>
            {WORK_FIELDS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Skill" optional>
          <input className="input" name="skill" maxLength={40} placeholder="Visa, admissions…" />
        </Field>
        <Field label="City" optional>
          <input className="input" name="city" maxLength={120} placeholder="Bengaluru" />
        </Field>
      </div>
      <p className="tiny muted">
        <Icon name="lock" size={13} /> Only members of this family can see your ask.
      </p>
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Icon name="send" size={17} />
          {busy ? "Posting…" : "Post ask"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function AsksPage() {
  const { familyId } = useParams<{ familyId: string }>();
  const family = useFamily(familyId);
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") as Status) || "open";
  const [asks, setAsks] = useState<HelpRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const prefill = params.get("new");

  useEffect(() => {
    let cancelled = false;
    setAsks(null);
    api("GET", `/api/v1/families/${familyId}/help-requests?status=${status}`).then((res) => {
      if (cancelled) return;
      if (res.status === 200) setAsks(res.body.requests);
      else {
        setAsks([]);
        setError(errorMessage(res, "Could not load asks."));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [familyId, status]);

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

  return (
    <>
      <FamilyHeader
        familyId={familyId!}
        family={family.data.family}
        role={family.data.membership.role}
      />
      <div className="feed" style={{ maxWidth: 760, margin: 0 }}>
        <div className="stack-xs">
          <h2 style={{ fontSize: "1.375rem" }}>Ask for help</h2>
          <p className="muted">
            Referrals, a good doctor, a college admission, a visa question: someone in the family
            probably knows. Banyan suggests relatives who might help.
          </p>
        </div>
        <AskComposer
          familyId={familyId!}
          initialTitle={prefill ?? ""}
          startOpen={prefill !== null}
        />
        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
        <div className="row-between">
          <div className="segmented" role="group" aria-label="Show">
            {(
              [
                ["open", "Open"],
                ["resolved", "Resolved"],
                ["all", "All"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() =>
                  setParams(value === "open" ? {} : { status: value }, { replace: true })
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {asks === null ? (
          <div className="ask-list" role="status" aria-label="Loading asks">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ask-card" aria-hidden="true">
                <Skeleton width={40} height={40} />
                <div className="stack-xs" style={{ flex: 1 }}>
                  <Skeleton width="70%" height={16} />
                  <Skeleton width="40%" />
                </div>
              </div>
            ))}
          </div>
        ) : asks.length === 0 ? (
          <div className="card">
            <EmptyState
              art="ask"
              title={status === "resolved" ? "Nothing resolved yet" : "No open asks right now"}
            >
              {status === "resolved"
                ? "When someone's ask is sorted, it moves here so the family can see what worked."
                : "When you need a referral, a recommendation or a hand with paperwork, ask here first."}
            </EmptyState>
          </div>
        ) : (
          <div className="ask-list">
            {asks.map((ask, i) => (
              <AskCard key={ask.id} ask={ask} index={i} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
