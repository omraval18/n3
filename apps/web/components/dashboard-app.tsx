"use client";

import Link from "next/link";
import { startTransition, useEffect, useState } from "react";
import {
  type ApiKeyRecord,
  type BucketRecord,
  fetchJson,
  formatDate
} from "./dashboard-client";

export function DashboardApp() {
  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    void refreshBuckets();
    void refreshApiKeys();
  }, []);

  async function refreshBuckets() {
    const data = await fetchJson<{ buckets: BucketRecord[] }>("/api/dashboard/buckets");
    setBuckets(data.buckets);
  }

  async function refreshApiKeys() {
    const data = await fetchJson<{ apiKeys: ApiKeyRecord[] }>("/api/v1/api-keys");
    setApiKeys(data.apiKeys);
  }

  async function handleCreateBucket(formData: FormData) {
    setIsBusy(true);
    setError(null);

    try {
      const name = String(formData.get("bucketName") ?? "");

      await fetchJson("/api/dashboard/buckets", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ name })
      });

      await refreshBuckets();
      startTransition(() => {
        setError(null);
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to create bucket.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCreateKey(formData: FormData) {
    setIsBusy(true);
    setError(null);

    try {
      const name = String(formData.get("apiKeyName") ?? "");
      const data = await fetchJson<{ apiKey: ApiKeyRecord; secretAccessKey: string }>(
        "/api/v1/api-keys",
        {
          method: "POST",
          headers: {
            "content-type": "application/json"
          },
          body: JSON.stringify({ name })
        }
      );

      setCreatedSecret(data.secretAccessKey);
      await refreshApiKeys();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to create API key.");
    } finally {
      setIsBusy(false);
    }
  }

  const activeKeys = apiKeys.filter((apiKey) => !apiKey.revokedAt);
  const latestBucket = buckets[0];

  return (
    <div className="dashboard-stack">
      <section className="ops-hero">
        <div>
          <p className="eyebrow">Control plane</p>
          <h2>Storage overview</h2>
          <p>
            Manage buckets, issue SDK credentials, and inspect object storage from
            focused bucket workspaces.
          </p>
        </div>
        <div className="ops-status">
          <span className="status-dot" />
          Filesystem adapter online
        </div>
      </section>

      <section className="metric-grid" aria-label="Storage metrics">
        <article className="metric-card">
          <span>Total buckets</span>
          <strong>{buckets.length}</strong>
          <p>{latestBucket ? `Latest: ${latestBucket.name}` : "Create your first bucket"}</p>
        </article>
        <article className="metric-card">
          <span>Active API keys</span>
          <strong>{activeKeys.length}</strong>
          <p>{apiKeys.length - activeKeys.length} revoked</p>
        </article>
        <article className="metric-card">
          <span>Region</span>
          <strong>local</strong>
          <p>Filesystem storage backend</p>
        </article>
      </section>

      <div className="dashboard-layout">
        <section className="surface-card bucket-console">
          <div className="section-header">
            <div>
              <p className="section-kicker">Buckets</p>
              <h2>Project buckets</h2>
              <p>Create a bucket, then open its workspace to upload and inspect files.</p>
            </div>
          </div>

          <form
            className="inline-form"
            action={(formData) => {
              void handleCreateBucket(formData);
            }}
          >
            <label className="sr-only" htmlFor="bucketName">
              Bucket name
            </label>
            <input id="bucketName" name="bucketName" placeholder="assets-prod" required />
            <button className="primary-button" type="submit" disabled={isBusy}>
              Create bucket
            </button>
          </form>

          {buckets.length > 0 ? (
            <div className="bucket-directory">
              {buckets.map((bucket) => (
                <Link
                  key={bucket.id}
                  className="bucket-card"
                  href={`/dashboard/buckets/${encodeURIComponent(bucket.name)}`}
                >
                  <span className="bucket-card-mark">{bucket.name.slice(0, 2)}</span>
                  <span>
                    <strong>{bucket.name}</strong>
                    <small>
                      {bucket.visibility.toLowerCase()} / {bucket.region}
                    </small>
                  </span>
                  <small>{formatDate(bucket.createdAt)}</small>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-panel">
              <strong>No buckets yet</strong>
              <p>Create `assets-prod` or `user-uploads` to start testing object flows.</p>
            </div>
          )}
        </section>

        <aside className="surface-card key-console">
          <div className="section-header compact">
            <div>
              <p className="section-kicker">Access</p>
              <h2>API keys</h2>
              <p>Secrets are shown once at creation.</p>
            </div>
          </div>

          <form
            className="inline-form stacked"
            action={(formData) => {
              void handleCreateKey(formData);
            }}
          >
            <label className="sr-only" htmlFor="apiKeyName">
              API key name
            </label>
            <input id="apiKeyName" name="apiKeyName" placeholder="local sdk key" required />
            <button className="primary-button" type="submit" disabled={isBusy}>
              Create key
            </button>
          </form>

          {createdSecret ? (
            <div className="secret-card">
              <span>New secret access key</span>
              <code>{createdSecret}</code>
            </div>
          ) : null}

          <div className="key-list">
            {apiKeys.slice(0, 5).map((apiKey) => (
              <article key={apiKey.id} className="key-row">
                <div>
                  <strong>{apiKey.name}</strong>
                  <p>{apiKey.accessKeyId}</p>
                </div>
                <span className={apiKey.revokedAt ? "state-badge muted" : "state-badge"}>
                  {apiKey.revokedAt ? "revoked" : "active"}
                </span>
              </article>
            ))}
            {apiKeys.length === 0 ? (
              <div className="empty-panel compact">
                <strong>No API keys</strong>
                <p>Create one to use the SDK or curl endpoints.</p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <section className="surface-card sdk-panel">
        <div className="section-header">
          <div>
            <p className="section-kicker">SDK quick start</p>
            <h2>Use the typed client</h2>
            <p>Use the latest visible key ID and the one-time secret from creation.</p>
          </div>
        </div>
        <pre className="sdk-snippet">
{`import { N3Client } from "@repo/sdk";

const client = new N3Client({
  endpoint: "http://localhost:3000",
  accessKeyId: "${apiKeys[0]?.accessKeyId ?? "n3_live_your_key"}",
  secretAccessKey: "${createdSecret ?? "your_secret"}"
});

await client.putObject({
  bucketName: "${latestBucket?.name ?? "assets-prod"}",
  key: "docs/readme.txt",
  body: new Blob(["hello storage"], { type: "text/plain" }),
  contentType: "text/plain"
});`}
        </pre>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
