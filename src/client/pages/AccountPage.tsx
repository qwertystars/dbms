import { useEffect, useState, type FormEvent, type SubmitEvent } from "react";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import {
  Alert,
  Avatar,
  Card,
  CopyField,
  Field,
  Icon,
  PageHeader,
  Skeleton,
  useBusy,
} from "~/client/components/ui";
import { useSession } from "~/client/session";
import { useTheme } from "~/client/theme";

export function AccountPage() {
  const { me, refresh } = useAuth();
  const { signOut } = useSession();
  const { theme, toggle } = useTheme();
  const [credentials, setCredentials] = useState<{
    username: string | null;
    hasPassword: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingName, runName] = useBusy();
  const [savingCredentials, runCredentials] = useBusy();

  useEffect(() => {
    void api("GET", "/api/v1/me/credentials").then((res) => {
      if (res.status === 200) setCredentials(res.body);
      else setError(errorMessage(res, "Could not load your account settings."));
    });
  }, []);

  async function saveName(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const displayName = String(new FormData(e.currentTarget).get("displayName") ?? "").trim();
    const res = await runName(() => api("PATCH", "/api/v1/me", { displayName }));
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Couldn't save your name.") : null);
      return;
    }
    await refresh();
    setError(null);
    setNotice("Your name was saved.");
  }

  async function saveCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    setNotice(null);
    setError(null);
    if (data.get("password") !== data.get("confirm")) {
      setError("The two passwords do not match.");
      return;
    }
    const res = await runCredentials(() =>
      api("PUT", "/api/v1/me/credentials", {
        username: data.get("username"),
        password: data.get("password"),
        ...(credentials?.hasPassword ? { currentPassword: data.get("currentPassword") } : {}),
      }),
    );
    if (!res || res.status !== 200) {
      setError(res ? errorMessage(res, "Could not save your credentials.") : null);
      return;
    }
    setCredentials(res.body);
    formElement.reset();
    setNotice("Credentials saved. Your other sessions were signed out.");
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <Icon name="user" size={15} />
            Your account
          </>
        }
        title="Account"
        description="Your name, how you sign in, and how Banyan looks."
      />

      <div className="grid-2">
        <div className="stack">
          {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
          {notice && (
            <Alert kind="success" onClose={() => setNotice(null)}>
              {notice}
            </Alert>
          )}

          <Card title="Your name" description="Family members and friends see this.">
            <form className="form" onSubmit={saveName}>
              <div className="row" style={{ gap: 14 }}>
                <Avatar name={me?.displayName} size="lg" />
                <div style={{ flex: 1, minWidth: 180 }}>
                  <Field label="Display name">
                    <input
                      className="input"
                      name="displayName"
                      required
                      maxLength={120}
                      defaultValue={me?.displayName ?? ""}
                      key={me?.displayName}
                    />
                  </Field>
                </div>
              </div>
              <div>
                <button type="submit" className="btn btn-primary" disabled={savingName}>
                  {savingName ? "Saving…" : "Save name"}
                </button>
              </div>
            </form>
          </Card>

          <Card
            title={
              credentials?.hasPassword ? "Change your password" : "Add a username and password"
            }
            description={
              credentials?.hasPassword
                ? "Your current password is required."
                : "Keep signing in with Google, or add a password as well."
            }
          >
            {credentials === null ? (
              <Skeleton height={120} />
            ) : (
              <form onSubmit={saveCredentials} className="form">
                {!credentials.hasPassword && (
                  <p className="muted small">
                    Signed in with Google more than ten minutes ago?{" "}
                    <a href="/api/auth/google?returnTo=%2Fapp%2Faccount">Sign in again</a> first.
                  </p>
                )}
                <Field label="Username">
                  <input
                    className="input"
                    name="username"
                    defaultValue={credentials.username ?? ""}
                    required
                    minLength={3}
                    maxLength={32}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                </Field>
                {credentials.hasPassword && (
                  <Field label="Current password">
                    <input
                      className="input"
                      type="password"
                      name="currentPassword"
                      required
                      maxLength={128}
                      autoComplete="current-password"
                    />
                  </Field>
                )}
                <div className="form-grid">
                  <Field label="New password" hint="At least 12 characters.">
                    <input
                      className="input"
                      type="password"
                      name="password"
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="Confirm new password">
                    <input
                      className="input"
                      type="password"
                      name="confirm"
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
                <div>
                  <button className="btn btn-primary" disabled={savingCredentials}>
                    {savingCredentials ? "Saving…" : "Save credentials"}
                  </button>
                </div>
              </form>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title="Appearance" description="Notebook by day, slate by night.">
            <div className="stack-sm">
              <div className="row-between">
                <span className="small">
                  Theme: <strong>{theme === "slate" ? "Slate (dark)" : "Notebook (light)"}</strong>
                </span>
                <button type="button" className="btn btn-sm" onClick={toggle}>
                  <Icon name={theme === "slate" ? "sun" : "moon"} size={16} />
                  Switch
                </button>
              </div>
              <p className="muted tiny">
                With no choice stored, Banyan follows your device setting.
              </p>
            </div>
          </Card>

          <Card title="Your account ID" description="Relatives need this to send a friend request.">
            {me?.id ? (
              <CopyField value={me.id} label="Your account ID" />
            ) : (
              <Skeleton height={44} />
            )}
          </Card>

          <Card title="Sign out">
            <div className="stack-sm">
              <p className="muted small">Signing out ends this session on this device only.</p>
              <div>
                <button type="button" className="btn" onClick={() => void signOut()}>
                  <Icon name="logout" size={17} />
                  Sign out
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
