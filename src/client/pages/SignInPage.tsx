import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "~/client/auth";
import { Brand, ThemeToggle } from "~/client/components/AppLayout";
import { PasswordForm } from "~/client/components/PasswordForm";
import { Alert, Field, Icon } from "~/client/components/ui";
import { useAuthConfig } from "~/client/session";

// Only allow same-site paths, mirroring the server-side check.
function useReturnTo() {
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("returnTo") || "";
  return requested.startsWith("/") && !requested.startsWith("//") ? requested : "/app";
}

export function SignInPage() {
  return <AuthPage mode="sign-in" />;
}

export function SignUpPage() {
  return <AuthPage mode="sign-up" />;
}

const STORY_ASKS = [
  { icon: "briefcase", text: "“Who could refer me at Infosys?”" },
  { icon: "medical", text: "“A good orthopaedic surgeon in Chennai?”" },
  { icon: "cap", text: "“Who has done a US student visa?”" },
] as const;

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86a5.4 5.4 0 0 1-5.07-3.73H.96v2.33A8.99 8.99 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.93 10.69a5.4 5.4 0 0 1 0-3.38V4.98H.96a9 9 0 0 0 0 8.04l2.97-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A8.99 8.99 0 0 0 .96 4.98L3.93 7.3A5.4 5.4 0 0 1 9 3.58z"
      />
    </svg>
  );
}

function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const { status } = useAuth();
  const config = useAuthConfig();
  const returnTo = useReturnTo();
  const [params] = useSearchParams();
  const register = mode === "sign-up";

  if (status === "authed") return <Navigate to={returnTo} replace />;

  return (
    <div className="auth-shell">
      <aside className="auth-story">
        <Brand to="/" />
        <div className="auth-quote">
          <h1>The family you already have.</h1>
          <p>
            Banyan is a private register of who does what in your family, so the next favour is one
            message away.
          </p>
          <div className="auth-asks" aria-hidden="true">
            {STORY_ASKS.map((ask) => (
              <span key={ask.text} className="auth-ask">
                <Icon name={ask.icon} size={18} />
                {ask.text}
              </span>
            ))}
          </div>
        </div>
        <p className="small" style={{ opacity: 0.8 }}>
          Every branch has roots. Private by default, invitation only.
        </p>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="row-between auth-mobile-brand">
            <Brand to="/" />
            <ThemeToggle />
          </div>
          <div className="card stack">
            {config.devSignIn ? (
              <DevSignIn returnTo={returnTo} />
            ) : (
              <>
                <div className="stack-xs">
                  <h1 style={{ fontSize: "1.625rem" }}>
                    {register ? "Create your account" : "Welcome back"}
                  </h1>
                  <p className="muted">
                    {register
                      ? "One account, every family you belong to."
                      : "Sign in to your family's register."}
                  </p>
                </div>
                {params.get("error") === "google" && (
                  <Alert>Google sign-in was cancelled or failed. Try again.</Alert>
                )}
                <PasswordForm register={register} returnTo={returnTo} />
                {config.googleSignIn && (
                  <>
                    <div className="divider">or</div>
                    <a
                      className="btn btn-block google-btn"
                      href={`/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`}
                    >
                      <GoogleGlyph />
                      Continue with Google
                    </a>
                    <p className="muted tiny">
                      Google only identifies you. Family access always needs an invitation.
                    </p>
                  </>
                )}
                <p className="small" style={{ textAlign: "center" }}>
                  {register ? "Already have an account? " : "New to Banyan? "}
                  <Link
                    to={`${register ? "/sign-in" : "/sign-up"}?returnTo=${encodeURIComponent(returnTo)}`}
                  >
                    {register ? "Sign in" : "Create an account"}
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function DevSignIn({ returnTo }: { returnTo: string }) {
  return (
    <>
      <div className="stack-xs">
        <h1 style={{ fontSize: "1.625rem" }}>Sign in</h1>
        <p className="muted">Development sign-in. Any user ID works.</p>
      </div>
      <form action="/api/auth/login" method="post" className="form">
        <input type="hidden" name="returnTo" value={returnTo} />
        <Field label="User ID" hint="A unique identifier, for example user-1.">
          <input
            className="input"
            name="subject"
            required
            placeholder="user-1"
            autoComplete="username"
            autoFocus
          />
        </Field>
        <Field label="Display name" optional>
          <input className="input" name="displayName" placeholder="Meena Iyer" />
        </Field>
        <button type="submit" className="btn btn-primary btn-block">
          Sign in
          <Icon name="chevronRight" size={17} />
        </button>
      </form>
    </>
  );
}
