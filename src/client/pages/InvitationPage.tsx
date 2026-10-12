import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "~/client/api";
import { useAuth } from "~/client/auth";
import { Brand } from "~/client/components/AppLayout";
import { Icon, Loading } from "~/client/components/ui";

export function InvitationPage() {
  const { token } = useParams<{ token: string }>();
  const { status } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authed" || !token) return;
    let cancelled = false;
    api("POST", `/api/v1/invitations/${token}/accept`, {}).then((res) => {
      if (cancelled) return;
      if (res.status === 200) {
        navigate(`/app/families/${res.body.membership.familyId}`, { replace: true });
      } else {
        setError(errorMessage(res, "This invitation could not be accepted."));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [status, token, navigate]);

  if (status === "loading") {
    return (
      <main className="center-screen">
        <Loading label="Checking your invitation…" />
      </main>
    );
  }
  if (status === "anon") {
    return (
      <Navigate to={`/sign-in?returnTo=${encodeURIComponent(`/invitations/${token}`)}`} replace />
    );
  }

  return (
    <main className="center-screen">
      <div className="standalone">
        <Brand to="/app" />
        {error ? (
          <div className="card stack-sm">
            <span className="badge badge-pen" style={{ alignSelf: "center" }}>
              <Icon name="alert" size={13} />
              Invitation
            </span>
            <h1 style={{ fontSize: "1.375rem" }}>This invitation did not work</h1>
            <p className="muted">{error}</p>
            <p className="muted small">
              Links expire after seven days and work only once. Ask the family creator for a new
              one.
            </p>
            <div className="row" style={{ justifyContent: "center" }}>
              <Link to="/app" className="btn btn-primary">
                Go to your home
              </Link>
            </div>
          </div>
        ) : (
          <div className="card">
            <Loading label="Joining the family…" />
          </div>
        )}
      </div>
    </main>
  );
}
