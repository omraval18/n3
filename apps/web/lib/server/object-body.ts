import { Readable } from "node:stream";
import type { StorageBody } from "@repo/storage-core";

const defaultMaxObjectSizeBytes = 10 * 1024 * 1024;

export class MaxObjectSizeExceededError extends Error {
  constructor(readonly maxBytes: number) {
    super(`Object exceeds the configured ${maxBytes} byte limit.`);
    this.name = "MaxObjectSizeExceededError";
  }
}

export function getMaxObjectSizeBytes() {
  const configured = Number(process.env.N3_MAX_OBJECT_SIZE_BYTES);

  if (Number.isSafeInteger(configured) && configured > 0) {
    return configured;
  }

  return defaultMaxObjectSizeBytes;
}

export function enforceMaxObjectSize(body: StorageBody, maxBytes = getMaxObjectSizeBytes()): StorageBody {
  if (body instanceof Uint8Array) {
    if (body.byteLength > maxBytes) {
      throw new MaxObjectSizeExceededError(maxBytes);
    }

    return singleChunk(body);
  }

  return limitAsyncIterable(body, maxBytes);
}

async function* singleChunk(body: Uint8Array) {
  yield body;
}

async function* limitAsyncIterable(body: Exclude<StorageBody, Uint8Array>, maxBytes: number) {
  let bytesRead = 0;

  for await (const chunk of toAsyncIterable(body)) {
    const normalized = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytesRead += normalized.byteLength;

    if (bytesRead > maxBytes) {
      throw new MaxObjectSizeExceededError(maxBytes);
    }

    yield normalized;
  }
}

async function* toAsyncIterable(body: Exclude<StorageBody, Uint8Array>) {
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

function isReadableStream(value: Exclude<StorageBody, Uint8Array>): value is ReadableStream<Uint8Array> {
  return typeof value === "object" && value !== null && "getReader" in value;
}
