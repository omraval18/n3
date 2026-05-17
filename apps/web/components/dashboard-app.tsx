"use client";

import { startTransition, useEffect, useState } from "react";

type BucketRecord = {
  id: string;
  name: string;
  region: string;
  visibility: string;
};

type ApiKeyRecord = {
  id: string;
  name: string;
  accessKeyId: string;
  secretKeyPreview: string;
  scopes: string[];
  createdAt: string;
  revokedAt: string | null;
};

type ObjectRecord = {
  id: string;
  key: string;
  contentType: string;
  contentLength: number;
  etag: string;
  checksumSha256: string | null;
  metadata: Record<string, string>;
  lastModified: string;
};

type ApiErrorEnvelope = {
  error?: {
    message: string;
  };
};

function encodeObjectKey(key: string) {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorEnvelope;
    throw new Error(payload.error?.message ?? "Request failed.");
  }

  const payload = (await response.json()) as { data: T };
  return payload.data;
}

export function DashboardApp() {
  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [objects, setObjects] = useState<ObjectRecord[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<string>("");
  const [selectedObject, setSelectedObject] = useState<ObjectRecord | null>(null);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    void refreshBuckets();
    void refreshApiKeys();
  }, []);

  useEffect(() => {
    if (!selectedBucket && buckets[0]) {
      setSelectedBucket(buckets[0].name);
    }
  }, [buckets, selectedBucket]);

  useEffect(() => {
    if (selectedBucket) {
      void refreshObjects(selectedBucket);
    } else {
      setObjects([]);
      setSelectedObject(null);
    }
  }, [selectedBucket]);

  async function refreshBuckets() {
    const data = await fetchJson<{ buckets: BucketRecord[] }>("/api/v1/buckets");
    setBuckets(data.buckets);
  }

  async function refreshApiKeys() {
    const data = await fetchJson<{ apiKeys: ApiKeyRecord[] }>("/api/v1/api-keys");
    setApiKeys(data.apiKeys);
  }

  async function refreshObjects(bucketName: string) {
    const data = await fetchJson<{ objects: ObjectRecord[] }>(
      `/api/v1/buckets/${encodeURIComponent(bucketName)}/objects`
    );
    setObjects(data.objects);
    setSelectedObject((current) =>
      current ? data.objects.find((object) => object.key === current.key) ?? null : null
    );
  }

  async function handleCreateBucket(formData: FormData) {
    setIsBusy(true);
    setError(null);

    try {
      const name = String(formData.get("bucketName") ?? "");

      await fetchJson("/api/v1/buckets", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ name })
      });

      await refreshBuckets();
      startTransition(() => {
        setSelectedBucket(name);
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

  async function handleUpload(formData: FormData) {
    if (!selectedBucket) {
      return;
    }

    setIsBusy(true);
    setError(null);

    try {
      const file = formData.get("file");
      const objectKey = String(formData.get("objectKey") ?? "");

      if (!(file instanceof File)) {
        throw new Error("Choose a file to upload.");
      }

      await fetchJson<{ object: ObjectRecord }>(
        `/api/v1/buckets/${encodeURIComponent(selectedBucket)}/objects/${encodeObjectKey(objectKey)}`,
        {
          method: "PUT",
          headers: {
            "content-type": file.type || "application/octet-stream"
          },
          body: file
        }
      );

      await refreshObjects(selectedBucket);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to upload object.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSelectObject(objectKey: string) {
    if (!selectedBucket) {
      return;
    }

    try {
      const data = await fetchJson<{ object: ObjectRecord }>(
        `/api/v1/buckets/${encodeURIComponent(selectedBucket)}/object-metadata/${encodeObjectKey(objectKey)}`
      );
      setSelectedObject(data.object);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load metadata.");
    }
  }

  async function handleDeleteObject(objectKey: string) {
    if (!selectedBucket) {
      return;
    }

    setIsBusy(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/v1/buckets/${encodeURIComponent(selectedBucket)}/objects/${encodeObjectKey(objectKey)}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as ApiErrorEnvelope;
        throw new Error(payload.error?.message ?? "Failed to delete object.");
      }

      await refreshObjects(selectedBucket);

      if (selectedObject?.key === objectKey) {
        setSelectedObject(null);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to delete object.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="dashboard-grid">
      <section className="surface-card">
        <div className="section-header">
          <div>
            <h2>Buckets</h2>
            <p>Create buckets and inspect objects.</p>
          </div>
        </div>

        <form
          className="inline-form"
          action={(formData) => {
            void handleCreateBucket(formData);
          }}
        >
          <input name="bucketName" placeholder="photos" required />
          <button className="primary-button" type="submit" disabled={isBusy}>
            New bucket
          </button>
        </form>

        <div className="bucket-list">
          {buckets.map((bucket) => (
            <button
              key={bucket.id}
              className={bucket.name === selectedBucket ? "bucket-pill active" : "bucket-pill"}
              type="button"
              onClick={() => setSelectedBucket(bucket.name)}
            >
              {bucket.name}
            </button>
          ))}
        </div>

        <form
          className="upload-form"
          action={(formData) => {
            void handleUpload(formData);
          }}
        >
          <input name="objectKey" placeholder="docs/readme.txt" required />
          <input name="file" type="file" required />
          <button className="primary-button" type="submit" disabled={isBusy || !selectedBucket}>
            Upload object
          </button>
        </form>
      </section>

      <section className="surface-card">
        <div className="section-header">
          <div>
            <h2>API keys</h2>
            <p>Create machine credentials for the SDK.</p>
          </div>
        </div>

        <form
          className="inline-form"
          action={(formData) => {
            void handleCreateKey(formData);
          }}
        >
          <input name="apiKeyName" placeholder="CLI key" required />
          <button className="primary-button" type="submit" disabled={isBusy}>
            Create key
          </button>
        </form>

        {createdSecret ? (
          <div className="secret-card">
            <span>New secret</span>
            <code>{createdSecret}</code>
          </div>
        ) : null}

        <div className="table-list">
          {apiKeys.map((apiKey) => (
            <article key={apiKey.id} className="table-row">
              <div>
                <strong>{apiKey.name}</strong>
                <p>{apiKey.accessKeyId}</p>
              </div>
              <code>{apiKey.secretKeyPreview}</code>
            </article>
          ))}
        </div>
      </section>

      <section className="surface-card wide">
        <div className="section-header">
          <div>
            <h2>Objects</h2>
            <p>{selectedBucket ? `Bucket: ${selectedBucket}` : "Choose a bucket first."}</p>
          </div>
        </div>

        <div className="objects-grid">
          <div className="table-list">
            {objects.map((object) => (
              <article key={object.id} className="table-row object-row">
                <button type="button" onClick={() => void handleSelectObject(object.key)}>
                  <strong>{object.key}</strong>
                  <p>{object.contentType}</p>
                </button>
                <div className="object-actions">
                  <a
                    className="ghost-button link-button"
                    href={`/api/v1/buckets/${encodeURIComponent(selectedBucket)}/objects/${encodeObjectKey(object.key)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download
                  </a>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => void handleDeleteObject(object.key)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          <aside className="metadata-panel">
            <h3>Metadata</h3>
            {selectedObject ? (
              <dl className="metadata-list">
                <div>
                  <dt>Key</dt>
                  <dd>{selectedObject.key}</dd>
                </div>
                <div>
                  <dt>Size</dt>
                  <dd>{selectedObject.contentLength} bytes</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{selectedObject.contentType}</dd>
                </div>
                <div>
                  <dt>ETag</dt>
                  <dd>{selectedObject.etag}</dd>
                </div>
                <div>
                  <dt>User metadata</dt>
                  <dd>
                    <pre>{JSON.stringify(selectedObject.metadata, null, 2)}</pre>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="empty-state">Select an object to inspect its metadata.</p>
            )}
          </aside>
        </div>
      </section>

      <section className="surface-card wide">
        <div className="section-header">
          <div>
            <h2>SDK</h2>
            <p>Use the generated API key with the typed client package.</p>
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
  bucketName: "${selectedBucket || "files"}",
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
