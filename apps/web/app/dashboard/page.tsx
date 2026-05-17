import { SignOutButton } from "@/components/sign-out-button";
import { getSession } from "@/lib/get-session";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <main className="dashboard-shell">
      <section className="dashboard-panel">
        <div className="dashboard-header">
          <div>
            <p className="eyebrow">Authenticated</p>
            <h1>{session.user.name}</h1>
            <p className="dashboard-subtitle">{session.user.email}</p>
          </div>
          <SignOutButton />
        </div>

        <div className="session-grid">
          <article className="session-card">
            <span>User ID</span>
            <strong>{session.user.id}</strong>
          </article>
          <article className="session-card">
            <span>Session ID</span>
            <strong>{session.session.id}</strong>
          </article>
          <article className="session-card">
            <span>Session expires</span>
            <strong>{new Date(session.session.expiresAt).toLocaleString()}</strong>
          </article>
        </div>
      </section>
    </main>
  );
}
