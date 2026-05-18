"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type ObjectRecord,
  encodeObjectKey,
  fetchJson,
  formatBytes,
  formatDate
} from "./dashboard-client";

type BucketDetailAppProps = {
  bucketName: string;
};

export function BucketDetailApp({ bucketName }: BucketDetailAppProps) {
  const [objects, setObjects] = useState<ObjectRecord[]>([]);
  const [selectedObjectKey, setSelectedObjectKey] = useState<string | null>(null);
  const [prefix, setPrefix] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const selectedObject = useMemo(
    () => objects.find((object) => object.key === selectedObjectKey) ?? null,
    [objects, selectedObjectKey]
  );
  const totalBytes = objects.reduce((sum, object) => sum + object.contentLength, 0);

  const refreshObjects = useCallback(async (nextPrefix: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const query = nextPrefix ? `?prefix=${encodeURIComponent(nextPrefix)}` : "";
      const data = await fetchJson<{ objects: ObjectRecord[] }>(
        `/api/dashboard/buckets/${encodeURIComponent(bucketName)}/objects${query}`
      );
      setObjects(data.objects);
      setSelectedObjectKey((current) =>
        current && data.objects.some((object) => object.key === current)
          ? current
          : data.objects[0]?.key ?? null
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load objects.");
    } finally {
      setIsLoading(false);
    }
  }, [bucketName]);

  useEffect(() => {
    void refreshObjects(prefix);
  }, [prefix, refreshObjects]);

  async function handleUpload(formData: FormData) {
    setIsBusy(true);
    setError(null);

    try {
      const file = formData.get("file");
      const objectKey = String(formData.get("objectKey") ?? "");

      if (!(file instanceof File)) {
        throw new Error("Choose a file to upload.");
      }

      const data = await fetchJson<{ object: ObjectRecord }>(
        `/api/dashboard/buckets/${encodeURIComponent(bucketName)}/objects/${encodeObjectKey(objectKey)}`,
        {
          method: "PUT",
          headers: {
            "content-type": file.type || "application/octet-stream"
          },
          body: file
        }
      );

      setSelectedObjectKey(data.object.key);
      await refreshObjects(prefix);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to upload object.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDeleteObject(objectKey: string) {
    setIsBusy(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/dashboard/buckets/${encodeURIComponent(bucketName)}/objects/${encodeObjectKey(objectKey)}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: { message: string };
        };
        throw new Error(payload.error?.message ?? "Failed to delete object.");
      }

      await refreshObjects(prefix);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to delete object.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="bucket-workspace">
      <section className="metric-grid compact" aria-label="Bucket metrics">
        <article className="metric-card">
          <span>Objects</span>
          <strong>{objects.length}</strong>
          <p>{prefix ? `Filtered by ${prefix}` : "Current visible set"}</p>
        </article>
        <article className="metric-card">
          <span>Stored bytes</span>
          <strong>{formatBytes(totalBytes)}</strong>
          <p>Across listed objects</p>
        </article>
        <article className="metric-card">
          <span>Selected</span>
          <strong>{selectedObject ? formatBytes(selectedObject.contentLength) : "-"}</strong>
          <p>{selectedObject?.contentType ?? "No object selected"}</p>
        </article>
      </section>

      <section className="surface-card upload-console">
        <div className="section-header">
          <div>
            <p className="section-kicker">Ingress</p>
            <h2>Upload object</h2>
            <p>Object keys can include folder-like prefixes such as `avatars/user-123.png`.</p>
          </div>
        </div>
        <form
          className="upload-form detailed"
          action={(formData) => {
            void handleUpload(formData);
          }}
        >
          <label>
            Object key
            <input name="objectKey" placeholder="docs/readme.txt" required />
          </label>
          <label>
            File
            <input name="file" type="file" required />
          </label>
          <button className="primary-button" type="submit" disabled={isBusy}>
            {isBusy ? "Working..." : "Upload object"}
          </button>
        </form>
      </section>

      <section className="bucket-browser">
        <div className="surface-card object-table-card">
          <div className="section-header browser-header">
            <div>
              <p className="section-kicker">Objects</p>
              <h2>File browser</h2>
              <p>Filter by prefix, select an object, or download the raw bytes.</p>
            </div>
            <form
              className="prefix-form"
              action={(formData) => {
                const nextPrefix = String(formData.get("prefix") ?? "");
                setPrefix(nextPrefix);
              }}
            >
              <input name="prefix" placeholder="prefix/" defaultValue={prefix} />
              <button className="ghost-button" type="submit">
                Filter
              </button>
            </form>
          </div>

          {isLoading ? (
            <div className="skeleton-list" aria-label="Loading objects">
              <span />
              <span />
              <span />
            </div>
          ) : objects.length > 0 ? (
            <div className="object-table" role="table" aria-label="Bucket objects">
              <div className="object-table-head" role="row">
                <span>Key</span>
                <span>Type</span>
                <span>Size</span>
                <span>Modified</span>
                <span>Actions</span>
              </div>
              {objects.map((object) => (
                <button
                  key={object.id}
                  className={
                    object.key === selectedObjectKey
                      ? "object-table-row active"
                      : "object-table-row"
                  }
                  type="button"
                  role="row"
                  onClick={() => setSelectedObjectKey(object.key)}
                >
                  <span>
                    <strong>{object.key}</strong>
                    <small>{object.etag.slice(0, 18)}</small>
                  </span>
                  <span>{object.contentType}</span>
                  <span>{formatBytes(object.contentLength)}</span>
                  <span>{formatDate(object.lastModified)}</span>
                  <span className="object-actions" onClick={(event) => event.stopPropagation()}>
                    <a
                      className="ghost-button link-button"
                      href={`/api/dashboard/buckets/${encodeURIComponent(bucketName)}/objects/${encodeObjectKey(object.key)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download
                    </a>
                    <button
                      className="ghost-button danger"
                      type="button"
                      onClick={() => void handleDeleteObject(object.key)}
                      disabled={isBusy}
                    >
                      Delete
                    </button>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-panel browser-empty">
              <strong>No objects found</strong>
              <p>Upload a file or clear the prefix filter to inspect stored objects.</p>
            </div>
          )}
        </div>

        <aside className="metadata-panel pro">
          <div>
            <p className="section-kicker">Inspector</p>
            <h2>Object metadata</h2>
          </div>
          {selectedObject ? (
            <dl className="metadata-list">
              <div>
                <dt>Key</dt>
                <dd>{selectedObject.key}</dd>
              </div>
              <div>
                <dt>Content length</dt>
                <dd>{formatBytes(selectedObject.contentLength)}</dd>
              </div>
              <div>
                <dt>Content type</dt>
                <dd>{selectedObject.contentType}</dd>
              </div>
              <div>
                <dt>Checksum SHA-256</dt>
                <dd>{selectedObject.checksumSha256 ?? "Not recorded"}</dd>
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
            <p className="empty-state">Select an object to inspect version metadata.</p>
          )}
        </aside>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
