import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { AskTags } from "~/client/components/AskCard";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import { PersonCard } from "~/client/components/PersonCard";
import {
  Alert,
  Avatar,
  EmptyState,
  ErrorState,
  Icon,
  PageSkeleton,
  timeAgo,
  useBusy,
} from "~/client/components/ui";
import type { DirectoryPerson, HelpRequest } from "~/client/network";

interface Reply {
  id: string;
  authorAccountId: string;
  body: string;
  isOffer: boolean;
  createdAt: string;
  author: { id: string; displayName: string } | null;
}

interface AskDetail {
  request: HelpRequest;
  replies: Reply[];
  suggestions: DirectoryPerson[];
  canManage: boolean;
  canModerate: boolean;
}

export function AskPage() {
  const { familyId, askId } = useParams<{ familyId: string; askId: string }>();
  const family = useFamily(familyId);
  const { me } = useAuth();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<AskDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, runSend] = useBusy();
  const [updating, runUpdate] = useBusy();

  const load = useCallback(async () => {
    const res = await api("GET", `/api/v1/families/${familyId}/help-requests/${askId}`);
    if (res.status === 200) setDetail(res.body);
    else setLoadError(errorMessage(res, "This ask could not be found."));
  }, [familyId, askId]);

  useEffect(() => {
    setDetail(null);
    setLoadError(null);
    void load();
  }, [load]);

  if (family.error || loadError) {
    return (
      <ErrorState
        title="Could not open this ask"
        message={family.error ?? loadError ?? ""}
        onRetry={() => {
          setLoadError(null);
          void family.reload();
          void load();
        }}
      />
    );
  }
  if (!family.data || !detail) return <PageSkeleton />;

  const ask = detail.request;
  const resolved = ask.status === "RESOLVED";
  const asksPath = `/app/families/${familyId}/asks`;

  async function setStatus(status: "OPEN" | "RESOLVED") {
    const res = await runUpdate(() =>
      api("PATCH", `/api/v1/families/${familyId}/help-requests/${askId}`, { status }),
    );
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Couldn't update this ask.") : null);
      return;
    }
    setNotice(status === "RESOLVED" ? "Marked as resolved. Thank the family!" : "Reopened.");
    await load();
  }

  async function removeAsk() {
    if (!window.confirm("Delete this ask? Its replies will be hidden too.")) return;
    const res = await api("DELETE", `/api/v1/families/${familyId}/help-requests/${askId}`);
    if (res.status !== 200) {
      setError(errorMessage(res, "Couldn't delete this ask."));
      return;
    }
    navigate(asksPath);
  }

  async function removeReply(reply: Reply) {
    if (!window.confirm("Delete this reply?")) return;
    const res = await api("DELETE", `/api/v1/families/${familyId}/help-replies/${reply.id}`);
    if (res.status !== 200) {
      setError(errorMessage(res, "Couldn't delete the reply."));
      return;
    }
    await load();
  }

  async function sendReply(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const body = String(form.get("body") ?? "").trim();
    if (!body) return;
    const res = await runSend(() =>
      api("POST", `/api/v1/families/${familyId}/help-requests/${askId}/replies`, {
        body,
        offer: form.get("offer") === "on",
      }),
    );
    if (!res || res.status !== 201) {
      setError(res ? errorMessage(res, "Couldn't send your reply.") : null);
      return;
    }
    formEl.reset();
    setError(null);
    await load();
  }

  return (
    <>
      <FamilyHeader
        familyId={familyId!}
        family={family.data.family}
        role={family.data.membership.role}
      />
      <Link
        to={asksPath}
        className="btn btn-ghost btn-sm"
        style={{ marginBottom: 12, marginLeft: -8 }}
      >
        <Icon name="chevronLeft" size={16} />
        All asks
      </Link>

      <div className="grid-2">
        <div className="stack">
          <section className="card card-pad ask-detail-head">
            <div className="row">
              {resolved ? (
                <span className="badge badge-success">
                  <Icon name="check" size={13} />
                  Resolved
                </span>
              ) : (
                <span className="badge badge-pen">
                  <Icon name="ask" size={13} />
                  Open ask
                </span>
              )}
              <span className="tiny muted">{timeAgo(ask.createdAt)}</span>
            </div>
            <h1>{ask.title}</h1>
            <div className="row" style={{ gap: 10 }}>
              <Avatar name={ask.author?.displayName} size="sm" />
              <span>
                Asked by <strong>{ask.author?.displayName ?? "a former member"}</strong>
              </span>
            </div>
            {ask.details && <p className="prose">{ask.details}</p>}
            <AskTags ask={ask} />
            {(detail.canManage || detail.canModerate) && (
              <div className="row" style={{ paddingTop: 8 }}>
                {detail.canManage &&
                  (resolved ? (
                    <button
                      type="button"
                      className="btn"
                      disabled={updating}
                      onClick={() => void setStatus("OPEN")}
                    >
                      Reopen
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={updating}
                      onClick={() => void setStatus("RESOLVED")}
                    >
                      <Icon name="check" size={18} />
                      Mark as resolved
                    </button>
                  ))}
                {detail.canModerate && (
                  <button type="button" className="btn btn-danger" onClick={() => void removeAsk()}>
                    <Icon name="trash" size={17} />
                    Delete
                  </button>
                )}
              </div>
            )}
          </section>

          {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
          {notice && (
            <Alert kind="success" onClose={() => setNotice(null)}>
              {notice}
            </Alert>
          )}

          <section className="card" aria-labelledby="replies-title">
            <div className="card-header">
              <div>
                <h2 id="replies-title" style={{ fontSize: "1.0625rem" }}>
                  Replies
                </h2>
                <p>
                  {detail.replies.length === 0
                    ? "No replies yet."
                    : `${detail.replies.filter((r) => r.isOffer).length} offering to help`}
                </p>
              </div>
            </div>
            <div className="card-body">
              {detail.replies.length > 0 && (
                <ul className="list" style={{ marginBottom: 12 }}>
                  {detail.replies.map((reply) => (
                    <li key={reply.id} className="reply">
                      <Avatar name={reply.author?.displayName} size="sm" />
                      <div className="reply-main">
                        <div className="reply-head">
                          <span className="reply-author">
                            {reply.author?.displayName ?? "Former member"}
                          </span>
                          {reply.isOffer && (
                            <span className="badge badge-open">
                              <Icon name="heart" size={13} />
                              Can help
                            </span>
                          )}
                          <span className="tiny muted">{timeAgo(reply.createdAt)}</span>
                          {(reply.authorAccountId === me?.id ||
                            family.data!.membership.role === "CREATOR") && (
                            <button
                              type="button"
                              className="link-btn"
                              style={{ marginLeft: "auto" }}
                              onClick={() => void removeReply(reply)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <p className="reply-body">{reply.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {resolved ? (
                <p className="muted small">This ask is resolved, so replies are closed.</p>
              ) : (
                <form className="form" onSubmit={sendReply}>
                  <label className="field">
                    <span className="visually-hidden">Your reply</span>
                    <textarea
                      className="textarea"
                      name="body"
                      required
                      maxLength={2000}
                      rows={3}
                      placeholder={
                        detail.canManage
                          ? "Add an update or thank someone…"
                          : "Know someone? Share a name, a number or a tip…"
                      }
                    />
                  </label>
                  {!detail.canManage && (
                    <label className="check">
                      <input type="checkbox" name="offer" />
                      <span>
                        <strong>I can help with this</strong>
                        <span className="muted small">
                          Marks your reply as an offer so it stands out.
                        </span>
                      </span>
                    </label>
                  )}
                  <div>
                    <button type="submit" className="btn btn-primary" disabled={sending}>
                      <Icon name="send" size={17} />
                      {sending ? "Sending…" : "Send reply"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>

        <aside className="stack" aria-labelledby="suggested-title">
          <div className="stack-xs">
            <h2 id="suggested-title" style={{ fontSize: "1.125rem" }}>
              Relatives who might help
            </h2>
            <p className="muted small">
              Matched on field, city, skills and workplace. A nudge, not a ranking.
            </p>
          </div>
          {detail.suggestions.length === 0 ? (
            <div className="card">
              <EmptyState art="people" title="No obvious match yet">
                Tag the ask with a field or city, or browse who does what.
              </EmptyState>
            </div>
          ) : (
            <div className="people-grid" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
              {detail.suggestions.map((person, i) => (
                <PersonCard
                  key={person.id}
                  familyId={familyId!}
                  person={person}
                  index={i}
                  showMatch
                />
              ))}
            </div>
          )}
          <Link className="btn" to={`/app/families/${familyId}/people`}>
            <Icon name="users" size={18} />
            Browse who does what
          </Link>
        </aside>
      </div>
    </>
  );
}
