import type { Readable } from "node:stream";

export type StorageBackend = "filesystem" | "minio";

export type StorageBody =
  | AsyncIterable<Uint8Array>
  | Readable
  | ReadableStream<Uint8Array>
  | Uint8Array;

export type StoragePathInput = {
  projectId: string;
  bucketId: string;
  objectVersionId: string;
};

export type PutObjectInput = StoragePathInput & {
  body: StorageBody;
};

export type StoredObjectMetadata = {
  storageBackend: StorageBackend;
  storageKey: string;
  contentLength: number;
  etag: string;
  checksumSha256: string;
};

export type GetObjectResult = StoredObjectMetadata & {
  stream: Readable;
};

export interface StorageAdapter {
  putObject(input: PutObjectInput): Promise<StoredObjectMetadata>;
  getObject(input: StoragePathInput): Promise<GetObjectResult>;
  headObject(input: StoragePathInput): Promise<StoredObjectMetadata>;
  deleteObject(input: StoragePathInput): Promise<void>;
}

export class StorageObjectNotFoundError extends Error {
  constructor(storageKey: string) {
    super(`Stored object not found: ${storageKey}`);
    this.name = "StorageObjectNotFoundError";
  }
}

export class StoragePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoragePathError";
  }
}
