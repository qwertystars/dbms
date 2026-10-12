import { Link } from "react-router-dom";
import {
  fieldIcon,
  fieldLabel,
  matchSummary,
  roleLine,
  type DirectoryPerson,
} from "~/client/network";
import { Avatar, Icon, OpenToHelpBadge, lifeSpan, revealStyle } from "~/client/components/ui";

export function PersonCard({
  familyId,
  person,
  index = 0,
  showMatch = false,
}: {
  familyId: string;
  person: DirectoryPerson;
  index?: number;
  showMatch?: boolean;
}) {
  const role = roleLine(person);
  const deceased = Boolean(person.dateOfDeath);
  // Help topics lead, and a skill that repeats one of them is not shown twice.
  const helpTags = person.helpTopics.slice(0, 2);
  const seen = new Set(helpTags.map((tag) => tag.toLowerCase()));
  const unique = person.skills.filter((skill) => !seen.has(skill.toLowerCase()));
  const tags = [...helpTags, ...unique.slice(0, 2)];
  const extra = person.helpTopics.length + unique.length - tags.length;

  return (
    <article className="person-card reveal" style={revealStyle(index)}>
      <div className="person-card-head">
        <Avatar name={person.name} mediaId={person.profileMediaId} deceased={deceased} size="lg" />
        <div style={{ minWidth: 0, flex: 1 }}>
          <Link to={`/app/families/${familyId}/people/${person.id}`} className="person-card-name">
            {person.name}
          </Link>
          {role ? (
            <p className="person-card-role">
              {role.role}
              {role.org && (
                <>
                  <span className="at"> at </span>
                  {role.org}
                </>
              )}
            </p>
          ) : (
            <p className="person-card-role muted">
              {deceased ? lifeSpan(person) : "Work not added yet"}
            </p>
          )}
        </div>
      </div>

      <div className="person-card-facts">
        {person.workField && (
          <span className="fact">
            <Icon name={fieldIcon(person.workField)} size={15} />
            {fieldLabel(person.workField)}
          </span>
        )}
        {person.city && (
          <span className="fact">
            <Icon name="pin" size={15} />
            {person.city}
          </span>
        )}
        {person.educationInstitution && (
          <span className="fact">
            <Icon name="cap" size={15} />
            {person.educationInstitution}
          </span>
        )}
      </div>

      {tags.length > 0 && (
        <div className="person-card-tags">
          {tags.map((tag, i) => (
            <span key={tag} className={`tag${i < helpTags.length ? " tag-help" : ""}`}>
              {tag}
            </span>
          ))}
          {extra > 0 && <span className="tag">+{extra}</span>}
        </div>
      )}

      {showMatch && person.matchedOn && person.matchedOn.length > 0 && (
        <p className="match-reasons">Suggested because: {matchSummary(person.matchedOn)}</p>
      )}

      {(person.openToHelp || person.phone || person.email) && (
        <div className="person-card-foot">
          {person.phone && (
            <a
              className="icon-btn"
              href={`tel:${person.phone}`}
              aria-label={`Call ${person.name}`}
              title={`Call ${person.phone}`}
            >
              <Icon name="phone" size={18} />
            </a>
          )}
          {person.email && (
            <a
              className="icon-btn"
              href={`mailto:${person.email}`}
              aria-label={`Email ${person.name}`}
              title={`Email ${person.email}`}
            >
              <Icon name="mail" size={18} />
            </a>
          )}
          {person.openToHelp && (
            <span className="person-card-open">
              <OpenToHelpBadge />
            </span>
          )}
        </div>
      )}
    </article>
  );
}
