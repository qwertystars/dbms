import { type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { familyInitial } from "~/client/components/FamilyNav";
import { Field, Icon, RoleBadge, revealStyle, useBusy } from "~/client/components/ui";

export interface FamilyListItem {
  family: { id: string; name: string; description?: string | null };
  membership: { role: string };
}

export function FamilyCard({ item, index = 0 }: { item: FamilyListItem; index?: number }) {
  const { family, membership } = item;
  return (
    <Link
      to={`/app/families/${family.id}`}
      className="card card-link reveal"
      style={revealStyle(index)}
    >
      <div className="family-card">
        <span className="family-crest" aria-hidden="true">
          {familyInitial(family.name)}
        </span>
        <div className="family-card-main">
          <h3>{family.name}</h3>
          <p>{family.description || "A private space for this family."}</p>
        </div>
        <RoleBadge role={membership.role} />
        <span className="chevron">
          <Icon name="chevronRight" size={18} />
        </span>
      </div>
    </Link>
  );
}

export function CreateFamilyForm({ onError }: { onError: (message: string) => void }) {
  const navigate = useNavigate();
  const [busy, run] = useBusy();

  async function createFamily(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = ((form.get("name") as string) || "").trim();
    const description = ((form.get("description") as string) || "").trim();
    if (!name) {
      onError("Give the family a name, like “The Iyers”.");
      return;
    }
    const res = await run(() =>
      api("POST", "/api/v1/families", { name, ...(description ? { description } : {}) }),
    );
    if (!res || res.status !== 201) {
      onError(
        res ? errorMessage(res, "Could not create the family.") : "Could not create the family.",
      );
      return;
    }
    navigate(`/app/families/${res.body.family.id}`);
  }

  return (
    <form onSubmit={createFamily} className="form">
      <Field label="Family name">
        <input className="input" name="name" placeholder="The Iyers" required maxLength={255} />
      </Field>
      <Field label="Description" optional>
        <textarea
          className="textarea"
          name="description"
          placeholder="Who belongs in this space?"
          maxLength={1000}
          rows={2}
        />
      </Field>
      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Icon name="plus" size={18} />
          {busy ? "Creating…" : "Create family"}
        </button>
      </div>
    </form>
  );
}
