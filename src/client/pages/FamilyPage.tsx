import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { AskRow } from "~/client/components/AskCard";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import { PersonForm } from "~/client/components/PersonForm";
import {
  Alert,
  Avatar,
  Card,
  CopyField,
  EmptyState,
  ErrorState,
  Icon,
  OpenToHelpBadge,
  PageSkeleton,
  RoleBadge,
  Skeleton,
  lifeSpan,
  plural,
  useBusy,
} from "~/client/components/ui";
import {
  fieldIcon,
  fieldLabel,
  roleLine,
  type DirectoryPerson,
  type HelpRequest,
} from "~/client/network";

interface Member {
  id: string;
  accountId: string;
  role: string;
  account?: { displayName: string };
}

export function FamilyPage() {
  const { familyId } = useParams<{ familyId: string }>();
  const family = useFamily(familyId);
  const { me } = useAuth();
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [people, setPeople] = useState<DirectoryPerson[] | null>(null);
  const [openToHelp, setOpenToHelp] = useState(0);
  const [asks, setAsks] = useState<HelpRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [adding, setAdding] = useState(params.get("add") === "1");
  const [inviteBusy, runInvite] = useBusy();
  const [memberBusy, runMember] = useBusy();
  const addRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [memberRes, directoryRes, askRes] = await Promise.all([
      api("GET", `/api/v1/families/${familyId}/members`),
      api("GET", `/api/v1/families/${familyId}/directory`),
      api("GET", `/api/v1/families/${familyId}/help-requests?status=open`),
    ]);
    setMembers(memberRes.status === 200 ? memberRes.body.members ?? [] : []);
    if (directoryRes.status === 200) {
      setPeople(directoryRes.body.people ?? []);
      setOpenToHelp(directoryRes.body.facets?.openToHelp ?? 0);
    } else setPeople([]);
    setAsks(askRes.status === 200 ? askRes.body.requests ?? [] : []);
  }, [familyId]);

  useEffect(() => {
    setMembers(null);
    setPeople(null);
    void load();
  }, [load]);

  useEffect(() => {
    if (adding) addRef.current?.scrollIntoView({ block: "center" });
  }, [adding]);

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
  const canEdit = role === "CREATOR" || role === "EDITOR";

  async function createInvitation(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const invitationRole = new FormData(e.currentTarget).get("role") as string;
    const res = await runInvite(() =>
      api("POST", `/api/v1/families/${familyId}/invitations`, { role: invitationRole }),
    );
    if (res?.status === 201 && res.body.token) {
      setInviteLink(`${window.location.origin}/invitations/${res.body.token}`);
      setError(null);
    } else {
      setError(res ? errorMessage(res, "Could not create an invitation.") : null);
    }
  }

  async function updateRole(membershipId: string, newRole: string) {
    const res = await runMember(() =>
      api("PATCH", `/api/v1/families/${familyId}/members/${membershipId}`, { role: newRole }),
    );
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Could not update the role.") : null);
      return;
    }
    setError(null);
    setNotice("Member role updated.");
    await load();
  }

  async function removeMember(member: Member) {
    const name = member.account?.displayName || "this member";
    if (!window.confirm(`Remove ${name} from the family? They lose access straight away.`)) return;
    const res = await runMember(() =>
      api("DELETE", `/api/v1/families/${familyId}/members/${member.id}`),
    );
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Could not remove the member.") : null);
      return;
    }
    setError(null);
    setNotice(`${name} was removed.`);
    await load();
  }

  const preview = (people ?? []).slice(0, 5);

  return (
    <>
      <FamilyHeader
        familyId={familyId!}
        family={family.data.family}
        role={role}
        actions={
          canEdit ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setAdding(true);
                setParams({}, { replace: true });
              }}
            >
              <Icon name="plus" size={16} />
              Add relative
            </button>
          ) : null
        }
      />

      <div className="stack">
        {family.data.family.description && (
          <p className="muted" style={{ maxWidth: "68ch", marginTop: -8 }}>
            {family.data.family.description}
          </p>
        )}
        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
        {notice && (
          <Alert kind="success" onClose={() => setNotice(null)}>
            {notice}
          </Alert>
        )}

        <div className="stat-row">
          <Link className="stat" to={`/app/families/${familyId}/people`}>
            <span className="stat-value">{people === null ? "—" : people.length}</span>
            <span className="stat-label">Relatives listed</span>
          </Link>
          <Link className="stat" to={`/app/families/${familyId}/people?open=1`}>
            <span className="stat-value">{people === null ? "—" : openToHelp}</span>
            <span className="stat-label">Open to help</span>
          </Link>
          <Link className="stat" to={`/app/families/${familyId}/asks`}>
            <span className="stat-value">{asks.length}</span>
            <span className="stat-label">Open asks</span>
          </Link>
        </div>

        <div className="grid-2">
          <div className="stack">
            <Card
              title="Who does what"
              description="The family's working life, at a glance"
              actions={
                <Link className="btn btn-sm" to={`/app/families/${familyId}/people`}>
                  Open directory
                </Link>
              }
              flush
            >
              {people === null ? (
                <div className="card-body stack-sm">
                  <Skeleton height={48} />
                  <Skeleton height={48} />
                  <Skeleton height={48} />
                </div>
              ) : people.length === 0 ? (
                <EmptyState
                  art="people"
                  title="No relatives yet"
                  action={
                    canEdit ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setAdding(true)}
                      >
                        <Icon name="plus" size={18} />
                        Add the first relative
                      </button>
                    ) : null
                  }
                >
                  {canEdit
                    ? "Start with yourself, then your parents. Add what each person does and where they live."
                    : "Editors of this family can add profiles."}
                </EmptyState>
              ) : (
                <>
                  <ul className="list">
                    {preview.map((person) => {
                      const work = roleLine(person);
                      return (
                        <li key={person.id}>
                          <Link
                            to={`/app/families/${familyId}/people/${person.id}`}
                            className="list-item"
                          >
                            <Avatar
                              name={person.name}
                              mediaId={person.profileMediaId}
                              deceased={Boolean(person.dateOfDeath)}
                            />
                            <div className="list-item-main">
                              <div className="list-item-title">{person.name}</div>
                              <div className="list-item-meta">
                                {work
                                  ? [work.role, work.org].filter(Boolean).join(" · ")
                                  : lifeSpan(person) || "No details yet"}
                                {person.city ? ` · ${person.city}` : ""}
                              </div>
                            </div>
                            {person.openToHelp ? (
                              <OpenToHelpBadge compact />
                            ) : person.workField ? (
                              <span className="badge">
                                <Icon name={fieldIcon(person.workField)} size={13} />
                                {fieldLabel(person.workField).split(" ")[0]}
                              </span>
                            ) : null}
                            <span className="chevron">
                              <Icon name="chevronRight" size={18} />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  {people.length > preview.length && (
                    <div className="card-body">
                      <Link className="btn btn-block" to={`/app/families/${familyId}/people`}>
                        See all {plural(people.length, "relative")}
                      </Link>
                    </div>
                  )}
                </>
              )}
            </Card>

            {canEdit && adding && (
              <div ref={addRef}>
                <Card
                  title="Add a relative"
                  description="What they do matters as much as when they were born."
                  actions={
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Close"
                      onClick={() => setAdding(false)}
                    >
                      <Icon name="x" size={20} />
                    </button>
                  }
                >
                  <PersonForm
                    familyId={familyId!}
                    onCancel={() => setAdding(false)}
                    onSaved={(person) => {
                      setNotice(`${person.name} was added to the family.`);
                      void load();
                    }}
                  />
                </Card>
              </div>
            )}

            <Card
              title="Open asks"
              description="Requests waiting for a hand"
              actions={
                <Link className="btn btn-sm" to={`/app/families/${familyId}/asks`}>
                  All asks
                </Link>
              }
            >
              {asks.length === 0 ? (
                <div className="stack-sm">
                  <p className="muted small">Nobody is waiting on help right now.</p>
                  <div>
                    <Link className="btn btn-sm" to={`/app/families/${familyId}/asks?new=`}>
                      <Icon name="ask" size={16} />
                      Ask the family
                    </Link>
                  </div>
                </div>
              ) : (
                <div>
                  {asks.slice(0, 4).map((ask) => (
                    <AskRow key={ask.id} ask={ask} />
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="stack">
            <Card
              title="Members"
              description={members ? `${plural(members.length, "account")} with access` : undefined}
              flush
            >
              {members === null ? (
                <div className="card-body">
                  <Skeleton height={40} />
                </div>
              ) : (
                <ul className="list">
                  {members.map((member) => (
                    <li key={member.id} className="list-item">
                      <Avatar name={member.account?.displayName} size="sm" />
                      <div className="list-item-main">
                        <div className="list-item-title">
                          {member.account?.displayName || "Unknown"}
                          {member.accountId === me?.id && <span className="muted"> (you)</span>}
                        </div>
                      </div>
                      {role === "CREATOR" && member.role !== "CREATOR" ? (
                        <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                          <select
                            className="select select-sm"
                            value={member.role}
                            disabled={memberBusy}
                            aria-label={`Role for ${member.account?.displayName || "member"}`}
                            onChange={(e) => void updateRole(member.id, e.target.value)}
                          >
                            <option value="EDITOR">Editor</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Remove ${member.account?.displayName || "member"}`}
                            disabled={memberBusy}
                            onClick={() => void removeMember(member)}
                          >
                            <Icon name="x" size={18} />
                          </button>
                        </div>
                      ) : (
                        <RoleBadge role={member.role} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {role === "CREATOR" && (
              <Card title="Invite a relative" description="A single-use link, valid for 7 days.">
                <div className="stack-sm">
                  <form onSubmit={createInvitation} className="inline-form">
                    <select className="select" name="role" required aria-label="Role">
                      <option value="EDITOR">As editor</option>
                      <option value="VIEWER">As viewer</option>
                    </select>
                    <button type="submit" className="btn btn-primary" disabled={inviteBusy}>
                      {inviteBusy ? "Creating…" : "Create link"}
                    </button>
                  </form>
                  {inviteLink && (
                    <>
                      <CopyField value={inviteLink} label="Invitation link" />
                      <p className="muted tiny">
                        Send this to the person you are inviting. It works once.
                      </p>
                    </>
                  )}
                </div>
              </Card>
            )}

            <Card title="Export" description="Everything you can see, as a file.">
              <div className="row">
                <a
                  className="btn btn-sm"
                  href={`/api/v1/families/${familyId}/export?format=json`}
                  download
                >
                  <Icon name="download" size={16} />
                  JSON
                </a>
                <a
                  className="btn btn-sm"
                  href={`/api/v1/families/${familyId}/export?format=csv`}
                  download
                >
                  <Icon name="download" size={16} />
                  CSV
                </a>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
