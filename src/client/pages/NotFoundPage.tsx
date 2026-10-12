import { Link } from "react-router-dom";
import { Brand } from "~/client/components/AppLayout";

export function NotFoundPage() {
  return (
    <main className="center-screen">
      <div className="standalone">
        <Brand to="/" />
        <div className="card stack-sm">
          <span className="big-number" aria-hidden="true">
            404
          </span>
          <h1 style={{ fontSize: "1.375rem" }}>This page is not in the register</h1>
          <p className="muted">
            The link may be old, or the family may have moved on. Your home page knows the way.
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link to="/app" className="btn btn-primary">
              Go to your home
            </Link>
            <Link to="/" className="btn">
              About Banyan
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
