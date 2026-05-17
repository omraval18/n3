import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import {
  type GetObjectResult,
  type PutObjectInput,
  type StorageAdapter,
  StorageObjectNotFoundError,
  StoragePathError,
  type StoragePathInput,
  type StoredObjectMetadata
} from "@repo/storage-core";

type FileSystemStorageAdapterOptions = {
  dataRoot: string;
};

type StoredMetadataFile = StoredObjectMetadata;

export class FileSystemStorageAdapter implements StorageAdapter {
  private readonly dataRoot: string;

  constructor(options: FileSystemStorageAdapterOptions) {
    this.dataRoot = resolve(options.dataRoot);
  }

  async putObject(input: PutObjectInput): Promise<StoredObjectMetadata> {
    const paths = this.getPaths(input);

    await mkdir(dirname(paths.blobPath), { recursive: true });

    const tempBlobPath = `${paths.blobPath}.tmp`;
    const tempMetadataPath = `${paths.metadataPath}.tmp`;
    const blobHandle = await open(tempBlobPath, "w");
    const hash = createHash("sha256");
    let contentLength = 0;

    try {
      for await (const chunk of toAsyncIterable(input.body)) {
        hash.update(chunk);
        contentLength += chunk.byteLength;
        await blobHandle.write(chunk);
      }

      await blobHandle.sync();
      await blobHandle.close();

      const checksumSha256 = hash.digest("hex");
      const metadata: StoredMetadataFile = {
        storageBackend: "filesystem",
        storageKey: paths.storageKey,
        contentLength,
        etag: checksumSha256,
        checksumSha256
      };

      await writeJsonFile(tempMetadataPath, metadata);
      await rename(tempBlobPath, paths.blobPath);
      await rename(tempMetadataPath, paths.metadataPath);

      return metadata;
    } catch (error) {
      await blobHandle.close().catch(() => undefined);
      await rm(tempBlobPath, { force: true }).catch(() => undefined);
      await rm(tempMetadataPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async getObject(input: StoragePathInput): Promise<GetObjectResult> {
    const paths = this.getPaths(input);
    const metadata = await this.readMetadata(paths.metadataPath, paths.storageKey);

    return {
      ...metadata,
      stream: createReadStream(paths.blobPath)
    };
  }

  async headObject(input: StoragePathInput): Promise<StoredObjectMetadata> {
    const paths = this.getPaths(input);

    return this.readMetadata(paths.metadataPath, paths.storageKey);
  }

  async deleteObject(input: StoragePathInput): Promise<void> {
    const paths = this.getPaths(input);

    await rm(paths.blobPath, { force: true });
    await rm(paths.metadataPath, { force: true });
  }

  private getPaths(input: StoragePathInput) {
    const projectId = assertSafeSegment(input.projectId);
    const bucketId = assertSafeSegment(input.bucketId);
    const objectVersionId = assertSafeSegment(input.objectVersionId);
    const storageKey = `${projectId}/${bucketId}/${objectVersionId}.blob`;
    const blobPath = resolve(this.dataRoot, storageKey);
    const metadataPath = resolve(this.dataRoot, `${projectId}/${bucketId}/${objectVersionId}.json`);

    assertWithinRoot(this.dataRoot, blobPath);
    assertWithinRoot(this.dataRoot, metadataPath);

    return {
      storageKey,
      blobPath,
      metadataPath
    };
  }

  private async readMetadata(
    metadataPath: string,
    storageKey: string
  ): Promise<StoredObjectMetadata> {
    try {
      const raw = await readFile(metadataPath, "utf8");

      return JSON.parse(raw) as StoredMetadataFile;
    } catch (error) {
      if (isMissingFileError(error)) {
        throw new StorageObjectNotFoundError(storageKey);
      }

      throw error;
    }
  }
}

function assertSafeSegment(value: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new StoragePathError("Unsafe storage path segment");
  }

  return value;
}

function assertWithinRoot(root: string, targetPath: string) {
  if (!targetPath.startsWith(root)) {
    throw new StoragePathError("Unsafe storage path segment");
  }
}

async function writeJsonFile(path: string, value: StoredMetadataFile) {
  const handle = await open(path, "w");

  try {
    await handle.writeFile(`${JSON.stringify(value)}\n`, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }
}

function isMissingFileError(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function* toAsyncIterable(body: PutObjectInput["body"]) {
  if (body instanceof Uint8Array) {
    yield body;
    return;
  }

  if (body instanceof Readable) {
    for await (const chunk of body) {
      yield Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    }
    return;
  }

  if (isReadableStream(body)) {
    const reader = body.getReader();

    try {
      while (true) {
        const result = await reader.read();

        if (result.done) {
          break;
        }

        yield result.value;
      }
    } finally {
      reader.releaseLock();
    }
    return;
  }

  for await (const chunk of body) {
    yield Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
  }
}

function isReadableStream(value: PutObjectInput["body"]): value is ReadableStream<Uint8Array> {
  return typeof value === "object" && value !== null && "getReader" in value;
}
