import { BucketDetailApp } from "@/components/bucket-detail-app";
import { SignOutButton } from "@/components/sign-out-button";
import { getSession } from "@/lib/get-session";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function BucketDetailPage({
  params
}: {
  params: Promise<{ bucketName: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const { bucketName } = await params;

  return (
    <main className="dashboard-shell">
      <section className="dashboard-panel">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">Bucket workspace</p>
            <h1>{decodeURIComponent(bucketName)}</h1>
            <p className="dashboard-subtitle">
              Upload, inspect, download, and remove objects in this bucket.
            </p>
          </div>
          <div className="header-actions">
            <Link className="ghost-button" href="/dashboard">
              Back to overview
            </Link>
            <SignOutButton />
          </div>
        </header>

        <BucketDetailApp bucketName={decodeURIComponent(bucketName)} />
      </section>
    </main>
  );
}
