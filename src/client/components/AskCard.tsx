import { Link } from "react-router-dom";
import { fieldIcon, fieldLabel, type HelpRequest } from "~/client/network";
import { Icon, plural, revealStyle, timeAgo } from "~/client/components/ui";

export function AskTags({ ask }: { ask: Pick<HelpRequest, "workField" | "skill" | "city"> }) {
  if (!ask.workField && !ask.skill && !ask.city) return null;
  return (
    <div className="ask-tags">
      {ask.workField && (
        <span className="tag">
          <Icon name={fieldIcon(ask.workField)} size={13} />
          {fieldLabel(ask.workField)}
        </span>
      )}
      {ask.skill && <span className="tag">{ask.skill}</span>}
      {ask.city && (
        <span className="tag">
          <Icon name="pin" size={13} />
          {ask.city}
        </span>
      )}
    </div>
  );
}

export function AskCard({ ask, index = 0 }: { ask: HelpRequest; index?: number }) {
  const resolved = ask.status === "RESOLVED";
  return (
    <article
      className={`ask-card reveal${resolved ? " is-resolved" : ""}`}
      style={revealStyle(index)}
    >
      <span className="ask-dot" aria-hidden="true">
        <Icon name={resolved ? "check" : "ask"} size={20} />
      </span>
      <div className="ask-main">
        <Link className="ask-title" to={`/app/families/${ask.familyId}/asks/${ask.id}`}>
          {ask.title}
        </Link>
        <AskTags ask={ask} />
        <div className="ask-meta">
          <span>
            {ask.author?.displayName ?? "Former member"} · {timeAgo(ask.createdAt)}
          </span>
          {resolved ? (
            <span className="badge badge-success">
              <Icon name="check" size={13} />
              Resolved
            </span>
          ) : ask.offerCount > 0 ? (
            <span className="badge badge-open">
              <Icon name="heart" size={13} />
              {plural(ask.offerCount, "offer")}
            </span>
          ) : null}
          {ask.replyCount > 0 && <span>{plural(ask.replyCount, "reply", "replies")}</span>}
        </div>
      </div>
    </article>
  );
}

export function AskRow({ ask }: { ask: HelpRequest }) {
  return (
    <Link className="ask-compact" to={`/app/families/${ask.familyId}/asks/${ask.id}`}>
      <span className="ask-dot" aria-hidden="true">
        <Icon name="ask" size={17} />
      </span>
      <span className="ask-main" style={{ gap: 2 }}>
        <span className="ask-title" style={{ fontSize: "1rem" }}>
          {ask.title}
        </span>
        <span className="ask-meta">
          {ask.author?.displayName ?? "Former member"}
          {ask.familyName ? ` · ${ask.familyName}` : ""} · {timeAgo(ask.createdAt)}
          {ask.offerCount > 0 && ` · ${plural(ask.offerCount, "offer")}`}
        </span>
      </span>
      <span className="chevron">
        <Icon name="chevronRight" size={18} />
      </span>
    </Link>
  );
}
