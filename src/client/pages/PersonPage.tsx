import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage, uploadImage } from "~/client/api";
import { FamilyHeader, useFamily } from "~/client/components/FamilyNav";
import { PersonForm, type PersonFormValues } from "~/client/components/PersonForm";
import {
  Alert,
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  OpenToHelpBadge,
  PageSkeleton,
  formatDate,
  lifeSpan,
  type IconName,
} from "~/client/components/ui";
import { fieldIcon, fieldLabel, roleLine, type DirectoryPerson } from "~/client/network";

interface Kin {
  id: string;
  name: string;
  profileMediaId: string | null;
  dateOfBirth: string | null;
  dateOfDeath: string | null;
  occupation: string | null;
}

export function PersonPage() {
  const { familyId, personId } = useParams<{ familyId: string; personId: string }>();
  const family = useFamily(familyId);
  const navigate = useNavigate();
  const [person, setPerson] = useState<(DirectoryPerson & PersonFormValues) | null>(null);
  const [kin, setKin] = useState<{ parents: Kin[]; children: Kin[] }>({
    parents: [],
    children: [],
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const load = useCallback(async () => {
    const [personRes, treeRes] = await Promise.all([
      api("GET", `/api/v1/families/${familyId}/people/${personId}`),
      api("GET", `/api/v1/families/${familyId}/tree?rootPersonId=${personId}&depth=1`),
    ]);
    if (personRes.status !== 200) {
      setLoadError(errorMessage(personRes, "This profile could not be found."));
      return;
    }
    setPerson(personRes.body.person);
    const people = new Map<string, Kin>((treeRes.body.people ?? []).map((p: Kin) => [p.id, p]));
    const edges: { parentPersonId: string; childPersonId: string }[] = treeRes.body.edges ?? [];
    const collect = (match: (edge: (typeof edges)[number]) => string | null) =>
      edges.map(match).flatMap((id) => (id && people.has(id) ? [people.get(id)!] : []));
    setKin({
      parents: collect((e) => (e.childPersonId === personId ? e.parentPersonId : null)),
      children: collect((e) => (e.parentPersonId === personId ? e.childPersonId : null)),
    });
  }, [familyId, personId]);

  useEffect(() => {
    setPerson(null);
    setLoadError(null);
    setEditing(false);
    void load();
  }, [load]);

  if (family.error || loadError) {
    return (
      <ErrorState
        title="Could not open this profile"
        message={family.error ?? loadError ?? ""}
        onRetry={() => {
          setLoadError(null);
          void family.reload();
          void load();
        }}
      />
    );
  }
  if (!family.data || !person) return <PageSkeleton />;

  const role = family.data.membership.role;
  const canEdit = role === "CREATOR" || role === "EDITOR";
  const canDelete = role === "CREATOR";
  const deceased = Boolean(person.dateOfDeath);
  const work = roleLine(person);
  const personLink = (id: string) => `/app/families/${familyId}/people/${id}`;

  async function setPhoto(profileMediaId: string | null) {
    const res = await api("PATCH", `/api/v1/families/${familyId}/people/${personId}`, {
      profileMediaId,
    });
    if (res.status !== 200) {
      setError(errorMessage(res, "Couldn't save the photo."));
      return;
    }
    setPerson(res.body.person);
    setError(null);
    setNotice(profileMediaId ? "Photo saved." : "Photo removed.");
  }

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const upload = await uploadImage(file, "PERSON_PROFILE", familyId);
      if (!upload.ok) {
        setError(upload.message);
        return;
      }
      await setPhoto(upload.mediaId);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePerson() {
    if (
      !window.confirm(
        `Remove ${person!.name} from this family? Their family-tree links are removed too.`,
      )
    ) {
      return;
    }
    const res = await api("DELETE", `/api/v1/families/${familyId}/people/${personId}`);
    if (res.status !== 200) {
      setError(errorMessage(res, "Could not remove this person."));
      return;
    }
    navigate(`/app/families/${familyId}/people`);
  }

  // Contact details belong to living people only; a deceased profile keeps the
  // stored values for editors but never displays them.
  const facts: { label: string; icon: IconName; value: ReactNode }[] = [
    person.workField
      ? { label: "Field", icon: fieldIcon(person.workField), value: fieldLabel(person.workField) }
      : null,
    person.city ? { label: "Lives in", icon: "pin" as IconName, value: person.city } : null,
    person.educationDegree || person.educationInstitution
      ? {
          label: "Studied",
          icon: "cap" as IconName,
          value: [person.educationDegree, person.educationInstitution].filter(Boolean).join(", "),
        }
      : null,
    person.dateOfBirth
      ? { label: "Born", icon: "cake" as IconName, value: formatDate(person.dateOfBirth) }
      : null,
    person.dateOfDeath
      ? { label: "Died", icon: "ring" as IconName, value: formatDate(person.dateOfDeath) }
      : null,
    !deceased && person.phone
      ? {
          label: "Phone",
          icon: "phone" as IconName,
          value: <a href={`tel:${person.phone}`}>{person.phone}</a>,
        }
      : null,
    !deceased && person.email
      ? {
          label: "Email",
          icon: "mail" as IconName,
          value: <a href={`mailto:${person.email}`}>{person.email}</a>,
        }
      : null,
    !deceased && person.address
      ? { label: "Address", icon: "home" as IconName, value: person.address }
      : null,
  ].flatMap((fact) => (fact ? [fact] : []));

  function kinList(list: Kin[], empty: string) {
    if (list.length === 0) return <p className="muted small">{empty}</p>;
    return (
      <div className="kin-list">
        {list.map((relative) => (
          <Link key={relative.id} to={personLink(relative.id)} className="kin">
            <Avatar
              name={relative.name}
              size="sm"
              mediaId={relative.profileMediaId}
              deceased={Boolean(relative.dateOfDeath)}
            />
            <span style={{ minWidth: 0 }}>
              <span className="kin-name">{relative.name}</span>
              <span className="kin-meta" style={{ display: "block" }}>
                {[relative.occupation, lifeSpan(relative)].filter(Boolean).join(" · ") ||
                  "Relative"}
              </span>
            </span>
            <span className="chevron">
              <Icon name="chevronRight" size={18} />
            </span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <>
      <FamilyHeader familyId={familyId!} family={family.data.family} role={role} hideTabs />

      {editing ? (
        <div className="stack">
          <Card title={`Edit ${person.name}`}>
            <PersonForm
              familyId={familyId!}
              person={{ ...person, id: personId }}
              onCancel={() => setEditing(false)}
              onSaved={(saved) => {
                setPerson(saved as DirectoryPerson & PersonFormValues);
                setEditing(false);
                setNotice("Profile saved.");
              }}
            />
          </Card>
        </div>
      ) : (
        <>
          <section className="profile-hero">
            <div className="profile-cover" />
            <div className="profile-body">
              <Avatar
                name={person.name}
                size="xl"
                mediaId={person.profileMediaId}
                deceased={deceased}
              />
              <div className="profile-ident stack-sm">
                <div>
                  <h1 className="profile-name">{person.name}</h1>
                  {work ? (
                    <p className="profile-role">
                      {work.role}
                      {work.org && (
                        <>
                          <span className="at"> at </span>
                          {work.org}
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="profile-role muted">
                      {deceased ? lifeSpan(person) : "No work details yet"}
                    </p>
                  )}
                </div>
                <div className="profile-facts">
                  {person.city && (
                    <span className="fact">
                      <Icon name="pin" size={16} />
                      {person.city}
                    </span>
                  )}
                  {person.workField && (
                    <span className="fact">
                      <Icon name={fieldIcon(person.workField)} size={16} />
                      {fieldLabel(person.workField)}
                    </span>
                  )}
                  {lifeSpan(person) && (
                    <span className="fact">
                      <Icon name={deceased ? "ring" : "cake"} size={16} />
                      {lifeSpan(person)}
                    </span>
                  )}
                  {person.openToHelp && <OpenToHelpBadge />}
                </div>
                <div className="profile-actions">
                  {!deceased && person.phone && (
                    <a className="btn btn-sm" href={`tel:${person.phone}`}>
                      <Icon name="phone" size={16} />
                      Call
                    </a>
                  )}
                  {!deceased && person.email && (
                    <a className="btn btn-sm" href={`mailto:${person.email}`}>
                      <Icon name="mail" size={16} />
                      Email
                    </a>
                  )}
                  {canEdit && (
                    <>
                      <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
                        <Icon name="pencil" size={16} />
                        Edit profile
                      </button>
                      <label className={`btn btn-sm${photoBusy ? " is-disabled" : ""}`}>
                        <Icon name="user" size={16} />
                        {photoBusy
                          ? "Uploading…"
                          : person.profileMediaId
                            ? "Change photo"
                            : "Add photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="visually-hidden"
                          disabled={photoBusy}
                          onChange={(e) => {
                            void choosePhoto(e.currentTarget.files?.[0]);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                      {person.profileMediaId && !photoBusy && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => void setPhoto(null)}
                        >
                          Remove photo
                        </button>
                      )}
                    </>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      onClick={() => void removePerson()}
                    >
                      <Icon name="trash" size={16} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          <div className="stack" style={{ marginBottom: 24 }}>
            {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
            {notice && (
              <Alert kind="success" onClose={() => setNotice(null)}>
                {notice}
              </Alert>
            )}
          </div>

          <div className="grid-2">
            <div className="stack">
              {(person.helpTopics.length > 0 || person.openToHelp) && (
                <section className="help-panel">
                  <h2>
                    <Icon name="heart" size={18} />
                    Happy to help with
                  </h2>
                  {person.helpTopics.length > 0 ? (
                    <div className="ask-tags" style={{ marginTop: 10 }}>
                      {person.helpTopics.map((topic) => (
                        <span key={topic} className="tag">
                          {topic}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p style={{ marginTop: 6 }}>
                      {person.name.split(" ")[0]} is open to being asked. Say hello.
                    </p>
                  )}
                  <p className="small" style={{ marginTop: 10, opacity: 0.85 }}>
                    Ask kindly, and say what you need.
                  </p>
                </section>
              )}

              {person.skills.length > 0 && (
                <Card title="Skills and expertise">
                  <div className="person-card-tags">
                    {person.skills.map((skill) => (
                      <span key={skill} className="tag">
                        {skill}
                      </span>
                    ))}
                  </div>
                </Card>
              )}

              <Card title="Details">
                {facts.length === 0 ? (
                  <p className="muted small">
                    Nothing recorded yet. {canEdit ? "Add what you know with “Edit profile”." : ""}
                  </p>
                ) : (
                  <dl className="facts">
                    {facts.map((fact) => (
                      <div key={fact.label}>
                        <dt aria-hidden="true">
                          <Icon name={fact.icon} size={16} />
                        </dt>
                        <span className="fact-label">{fact.label}</span>
                        <dd>{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </Card>

              {person.biography && (
                <Card title="Life story">
                  <p className="prose">{person.biography}</p>
                </Card>
              )}
            </div>

            <div className="stack">
              <Card title="In the family tree" description="Parents and children on record">
                <div className="stack-sm">
                  <div>
                    <p className="kin-label">Parents</p>
                    {kinList(kin.parents, "No parents recorded yet.")}
                  </div>
                  <div>
                    <p className="kin-label">Children</p>
                    {kinList(kin.children, "No children recorded yet.")}
                  </div>
                  <Link className="btn btn-sm" to={`/app/families/${familyId}/tree`}>
                    <Icon name="tree" size={16} />
                    Open the tree
                  </Link>
                </div>
              </Card>

              {!deceased && (
                <Card title="Need a hand?">
                  <div className="stack-sm">
                    <p className="muted small">
                      Post an ask and the family sees it, including relatives who match.
                    </p>
                    <Link className="btn" to={`/app/families/${familyId}/asks?new=`}>
                      <Icon name="ask" size={17} />
                      Ask the family
                    </Link>
                  </div>
                </Card>
              )}

              {person.skills.length === 0 && person.helpTopics.length === 0 && canEdit && (
                <div className="card">
                  <EmptyState
                    art="people"
                    title="Add what they can help with"
                    action={
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setEditing(true)}
                      >
                        <Icon name="pencil" size={17} />
                        Edit profile
                      </button>
                    }
                  >
                    Skills and help topics are what make the family directory useful.
                  </EmptyState>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
