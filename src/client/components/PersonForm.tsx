import { useId, useState, type SubmitEvent } from "react";
import { api, errorMessage } from "~/client/api";
import { Alert, Field, Icon, useBusy } from "~/client/components/ui";
import { WORK_FIELDS } from "~/client/network";

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 40;

export function TagField({
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");

  function commit(raw: string) {
    const tag = raw.replace(/,/g, " ").trim();
    setDraft("");
    if (!tag || tag.length > MAX_TAG_LENGTH || value.length >= MAX_TAGS) return;
    if (value.some((existing) => existing.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label} <span className="optional">(optional)</span>
      </label>
      <div className="tag-editor">
        {value.map((tag) => (
          <span key={tag} className="tag">
            {tag}
            <button
              type="button"
              className="tag-remove"
              aria-label={`Remove ${tag}`}
              onClick={() => onChange(value.filter((t) => t !== tag))}
            >
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          maxLength={MAX_TAG_LENGTH}
          placeholder={value.length === 0 ? placeholder : "Add another"}
          onChange={(e) => {
            const next = e.target.value;
            if (next.endsWith(",")) commit(next);
            else setDraft(next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(draft);
            } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => commit(draft)}
        />
      </div>
      <span className="field-hint">
        {hint ? `${hint} ` : ""}Press Enter after each one. {value.length}/{MAX_TAGS}
      </span>
    </div>
  );
}

export interface PersonFormValues {
  id?: string;
  name?: string;
  gender?: string;
  dateOfBirth?: string | null;
  dateOfDeath?: string | null;
  occupation?: string | null;
  organization?: string | null;
  workField?: string | null;
  city?: string | null;
  educationDegree?: string | null;
  educationInstitution?: string | null;
  skills?: string[];
  helpTopics?: string[];
  openToHelp?: boolean;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  biography?: string | null;
}

/**
 * One form for both "add a relative" and "edit profile". The networking fields
 * come first because they are the reason people open Banyan.
 */
export function PersonForm({
  familyId,
  person,
  onSaved,
  onCancel,
}: {
  familyId: string;
  person?: PersonFormValues;
  onSaved: (person: PersonFormValues, created: boolean) => void;
  onCancel?: () => void;
}) {
  const editing = Boolean(person?.id);
  const [skills, setSkills] = useState<string[]>(person?.skills ?? []);
  const [helpTopics, setHelpTopics] = useState<string[]>(person?.helpTopics ?? []);
  const [openToHelp, setOpenToHelp] = useState(Boolean(person?.openToHelp));
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useBusy();

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const text = (key: string) => {
      const value = String(form.get(key) ?? "").trim();
      return value === "" ? null : value;
    };
    const num = (key: string) => (form.get(key) ? Number(form.get(key)) : null);
    const payload = {
      name: String(form.get("name") ?? "").trim(),
      gender: String(form.get("gender") ?? ""),
      occupation: text("occupation"),
      organization: text("organization"),
      workField: text("workField"),
      city: text("city"),
      educationDegree: text("educationDegree"),
      educationInstitution: text("educationInstitution"),
      skills,
      helpTopics,
      openToHelp,
      dateOfBirth: text("dateOfBirth"),
      dateOfDeath: text("dateOfDeath"),
      email: text("email"),
      phone: text("phone"),
      address: text("address"),
      heightCm: num("heightCm"),
      weightKg: num("weightKg"),
      biography: text("biography"),
    };

    const res = await run(() =>
      editing
        ? api("PATCH", `/api/v1/families/${familyId}/people/${person!.id}`, payload)
        : api("POST", `/api/v1/families/${familyId}/people`, payload),
    );
    if (!res || res.status !== (editing ? 200 : 201)) {
      setError(
        res
          ? errorMessage(res, "Couldn't save this profile. Check the name and dates.")
          : "Couldn't save this profile.",
      );
      return;
    }
    if (!editing) {
      formEl.reset();
      setSkills([]);
      setHelpTopics([]);
      setOpenToHelp(false);
    }
    setError(null);
    onSaved(res.body.person, !editing);
  }

  return (
    <form className="form" onSubmit={submit}>
      {error && <Alert onClose={() => setError(null)}>{error}</Alert>}

      <div className="form-grid">
        <Field label="Full name">
          <input
            className="input"
            name="name"
            required
            maxLength={255}
            defaultValue={person?.name ?? ""}
            placeholder="Priya Iyer"
          />
        </Field>
        <Field label="Gender">
          <select className="select" name="gender" required defaultValue={person?.gender ?? ""}>
            <option value="" disabled>
              Select…
            </option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>
        </Field>
      </div>

      <div className="form-section">
        <p className="form-section-title">
          <Icon name="briefcase" size={17} />
          What they do
        </p>
        <div className="form-grid">
          <Field label="Role or job title" optional>
            <input
              className="input"
              name="occupation"
              maxLength={255}
              defaultValue={person?.occupation ?? ""}
              placeholder="Engineering manager"
            />
          </Field>
          <Field label="Organisation" optional>
            <input
              className="input"
              name="organization"
              maxLength={160}
              defaultValue={person?.organization ?? ""}
              placeholder="Infosys"
            />
          </Field>
          <Field label="Field of work" optional>
            <select className="select" name="workField" defaultValue={person?.workField ?? ""}>
              <option value="">Not recorded</option>
              {WORK_FIELDS.map((field) => (
                <option key={field.key} value={field.key}>
                  {field.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="City they live in" optional>
            <input
              className="input"
              name="city"
              maxLength={120}
              defaultValue={person?.city ?? ""}
              placeholder="Bengaluru"
            />
          </Field>
          <Field label="Degree" optional>
            <input
              className="input"
              name="educationDegree"
              maxLength={160}
              defaultValue={person?.educationDegree ?? ""}
              placeholder="B.E. Computer Science"
            />
          </Field>
          <Field label="Institution" optional>
            <input
              className="input"
              name="educationInstitution"
              maxLength={160}
              defaultValue={person?.educationInstitution ?? ""}
              placeholder="Anna University"
            />
          </Field>
          <div className="span-2">
            <TagField
              label="Skills and expertise"
              value={skills}
              onChange={setSkills}
              placeholder="Hiring, cloud, tax filing…"
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <p className="form-section-title">
          <Icon name="heart" size={17} />
          Happy to help with
        </p>
        <TagField
          label="Help topics"
          value={helpTopics}
          onChange={setHelpTopics}
          placeholder="Referrals, visa paperwork, college admissions…"
          hint="What relatives can ask them about."
        />
        <label className="check">
          <input
            type="checkbox"
            name="openToHelp"
            checked={openToHelp}
            onChange={(e) => setOpenToHelp(e.target.checked)}
          />
          <span>
            <strong>Open to being asked</strong>
            <span className="muted small">
              Shows an “open to help” mark in the directory and suggests them on matching asks.
            </span>
          </span>
        </label>
      </div>

      <details className="disclosure">
        <summary>
          <Icon name="chevronRight" size={16} />
          Life dates, contact and more
        </summary>
        <div className="form-grid">
          <Field label="Date of birth" optional>
            <input
              className="input"
              name="dateOfBirth"
              type="date"
              defaultValue={person?.dateOfBirth ?? ""}
            />
          </Field>
          <Field label="Date of death" optional>
            <input
              className="input"
              name="dateOfDeath"
              type="date"
              defaultValue={person?.dateOfDeath ?? ""}
            />
          </Field>
          <Field label="Email" optional hint="Shown only while a person is living.">
            <input
              className="input"
              name="email"
              type="email"
              maxLength={255}
              inputMode="email"
              defaultValue={person?.email ?? ""}
            />
          </Field>
          <Field label="Phone" optional>
            <input
              className="input"
              name="phone"
              type="tel"
              maxLength={50}
              inputMode="tel"
              defaultValue={person?.phone ?? ""}
            />
          </Field>
          <Field label="Address" optional className="span-2">
            <input
              className="input"
              name="address"
              maxLength={1000}
              defaultValue={person?.address ?? ""}
            />
          </Field>
          <Field label="Height (cm)" optional>
            <input
              className="input"
              name="heightCm"
              type="number"
              min="1"
              step="any"
              inputMode="numeric"
              defaultValue={person?.heightCm ?? ""}
            />
          </Field>
          <Field label="Weight (kg)" optional>
            <input
              className="input"
              name="weightKg"
              type="number"
              min="1"
              step="any"
              inputMode="numeric"
              defaultValue={person?.weightKg ?? ""}
            />
          </Field>
          <Field label="Life story" optional className="span-2">
            <textarea
              className="textarea"
              name="biography"
              maxLength={5000}
              rows={4}
              defaultValue={person?.biography ?? ""}
              placeholder="Where they grew up, what they are known for in the family…"
            />
          </Field>
        </div>
      </details>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : editing ? "Save changes" : "Add relative"}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
