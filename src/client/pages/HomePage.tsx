import { Link } from "react-router-dom";
import { useAuth } from "~/client/auth";
import { Brand, ThemeToggle } from "~/client/components/AppLayout";
import { Icon, OpenToHelpBadge, type IconName } from "~/client/components/ui";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "users",
    title: "Who does what",
    text: "A searchable family address book: role, employer, field, city, skills and degrees.",
  },
  {
    icon: "ask",
    title: "Ask for help",
    text: "Post a request and Banyan points to the relatives most likely to help.",
  },
  {
    icon: "tree",
    title: "The family tree",
    text: "Explicit parent and child links across generations, drawn as a tree you can read.",
  },
  {
    icon: "lock",
    title: "Private by default",
    text: "Invitation only, family-scoped. Friendship never grants access to a family.",
  },
];

const PREVIEW = [
  { name: "Priya Iyer", role: "Engineering manager at Infosys", city: "Bengaluru", open: true },
  { name: "Dr. Arun Iyer", role: "Orthopaedic surgeon", city: "Chennai", open: false },
  { name: "லட்சுமி Iyer", role: "Headmistress, retired", city: "Madurai", open: true },
];

export function HomePage() {
  const { status } = useAuth();
  const signedIn = status === "authed";

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Brand />
          <div className="topbar-user">
            <ThemeToggle />
            {signedIn ? (
              <Link to="/app" className="btn btn-primary btn-sm">
                Open Banyan
              </Link>
            ) : (
              <>
                <Link to="/sign-in" className="btn btn-ghost btn-sm hide-phone">
                  Sign in
                </Link>
                <Link to="/sign-up" className="btn btn-primary btn-sm">
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container">
        <section className="landing-hero">
          <div>
            <span className="eyebrow">Every branch has roots.</span>
            <h1>Your family already knows someone.</h1>
            <p>
              Banyan is a private register for one extended family: who does what, where they live,
              and what they are happy to be asked about. Referrals, doctors, admissions, paperwork —
              start with the people you are related to.
            </p>
            <div className="row">
              <Link to={signedIn ? "/app" : "/sign-up"} className="btn btn-primary btn-lg">
                {signedIn ? "Open Banyan" : "Start your family register"}
              </Link>
              {!signedIn && (
                <Link to="/sign-in" className="btn btn-lg">
                  I have an account
                </Link>
              )}
            </div>
          </div>
          <div className="landing-preview" aria-hidden="true">
            <span className="eyebrow">Who does what</span>
            {PREVIEW.map((person) => (
              <div key={person.name} className="person-card" style={{ gap: 8 }}>
                <div className="person-card-head">
                  <span className="avatar avatar-lg avatar-tone-1">
                    {person.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <span className="person-card-name">{person.name}</span>
                    <p className="person-card-role">{person.role}</p>
                  </div>
                </div>
                <div className="person-card-facts">
                  <span className="fact">
                    <Icon name="pin" size={15} />
                    {person.city}
                  </span>
                  {person.open && <OpenToHelpBadge />}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="features" aria-label="What Banyan does">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="card feature">
              <span className="feature-icon">
                <Icon name={feature.icon} size={20} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
