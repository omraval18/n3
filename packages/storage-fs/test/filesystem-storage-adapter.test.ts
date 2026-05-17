import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { StorageObjectNotFoundError } from "@repo/storage-core";
import { FileSystemStorageAdapter } from "../src/filesystem-storage-adapter";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (path) => {
      await rm(path, { recursive: true, force: true });
    })
  );
});

async function createAdapter() {
  const dataRoot = await mkdtemp(join(tmpdir(), "n3-storage-fs-"));
  tempDirs.push(dataRoot);

  return new FileSystemStorageAdapter({
    dataRoot
  });
}

describe("FileSystemStorageAdapter", () => {
  it("writes an object and returns deterministic metadata", async () => {
    const adapter = await createAdapter();

    const result = await adapter.putObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123",
      body: Buffer.from("hello world")
    });

    expect(result.storageBackend).toBe("filesystem");
    expect(result.storageKey).toBe("project_123/bucket_123/version_123.blob");
    expect(result.contentLength).toBe(11);
    expect(result.etag).toMatch(/^[a-f0-9]{64}$/);
    expect(result.checksumSha256).toBe(result.etag);

    const head = await adapter.headObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123"
    });

    expect(head).toEqual(result);
  });

  it("reads back a stored object stream", async () => {
    const adapter = await createAdapter();

    await adapter.putObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123",
      body: Buffer.from("hello world")
    });

    const result = await adapter.getObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123"
    });

    const chunks: Buffer[] = [];

    for await (const chunk of result.stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    expect(Buffer.concat(chunks).toString("utf8")).toBe("hello world");
    expect(result.storageKey).toBe("project_123/bucket_123/version_123.blob");
  });

  it("deletes stored objects and reports missing files consistently", async () => {
    const adapter = await createAdapter();

    await adapter.putObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123",
      body: Buffer.from("hello world")
    });

    await adapter.deleteObject({
      projectId: "project_123",
      bucketId: "bucket_123",
      objectVersionId: "version_123"
    });

    await expect(
      adapter.getObject({
        projectId: "project_123",
        bucketId: "bucket_123",
        objectVersionId: "version_123"
      })
    ).rejects.toBeInstanceOf(StorageObjectNotFoundError);

    await expect(
      adapter.headObject({
        projectId: "project_123",
        bucketId: "bucket_123",
        objectVersionId: "version_123"
      })
    ).rejects.toBeInstanceOf(StorageObjectNotFoundError);
  });

  it("rejects unsafe path segments before touching the filesystem", async () => {
    const adapter = await createAdapter();

    await expect(
      adapter.putObject({
        projectId: "../project_123",
        bucketId: "bucket_123",
        objectVersionId: "version_123",
        body: Buffer.from("hello world")
      })
    ).rejects.toThrow("Unsafe storage path segment");
  });
});
