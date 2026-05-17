import { DashboardApp } from "@/components/dashboard-app";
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
            <p className="eyebrow">Dashboard</p>
            <h1>{session.user.name}</h1>
            <p className="dashboard-subtitle">{session.user.email}</p>
          </div>
          <SignOutButton />
        </div>

        <DashboardApp />
      </section>
    </main>
  );
}
