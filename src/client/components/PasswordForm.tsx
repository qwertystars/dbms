import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "~/client/api";
import { useAuth } from "~/client/auth";
import { Alert, Field, Icon } from "~/client/components/ui";

export function PasswordForm({ register, returnTo }: { register: boolean; returnTo: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { refresh } = useAuth();
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await api("POST", `/api/auth/password/${register ? "register" : "login"}`, {
      username: form.get("username"),
      password: form.get("password"),
      ...(register ? { displayName: form.get("displayName") } : {}),
    });
    setBusy(false);
    if (result.status !== 200 && result.status !== 201) {
      setError(
        result.body.error?.message ?? "That did not work. Check your details and try again.",
      );
      return;
    }
    await refresh();
    navigate(returnTo, { replace: true });
  }

  return (
    <form onSubmit={submit} className="form">
      {error && <Alert>{error}</Alert>}
      {register && (
        <Field label="Your name" hint="How your family will see you.">
          <input
            className="input"
            name="displayName"
            required
            maxLength={100}
            autoComplete="name"
            placeholder="Meena Iyer"
          />
        </Field>
      )}
      <Field
        label="Username"
        hint={register ? "3–32 letters, numbers or underscores; start with a letter." : undefined}
      >
        <input
          className="input"
          name="username"
          required
          minLength={3}
          maxLength={32}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Field label="Password" hint={register ? "At least 12 characters." : undefined}>
        <input
          className="input"
          type="password"
          name="password"
          required
          minLength={register ? 12 : 1}
          maxLength={128}
          autoComplete={register ? "new-password" : "current-password"}
        />
      </Field>
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
        {!busy && <Icon name="chevronRight" size={17} />}
      </button>
    </form>
  );
}
