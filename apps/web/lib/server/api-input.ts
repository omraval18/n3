import {
  bucketNameSchema,
  objectKeySchema,
  objectMetadataSchema
} from "@repo/validation";

type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: "bad_request"; message: string };

export async function parseJsonBody(request: Request): Promise<ParseResult<unknown>> {
  try {
    return {
      ok: true,
      value: await request.json()
    };
  } catch {
    return {
      ok: false,
      code: "bad_request",
      message: "Invalid JSON request body."
    };
  }
}

export function parseValidatedBucketName(bucketName: string): ParseResult<string> {
  const parsed = bucketNameSchema.safeParse(bucketName);

  if (!parsed.success) {
    return zodFailure(parsed.error, "Invalid bucket name.");
  }

  return {
    ok: true,
    value: parsed.data
  };
}

export function parseValidatedObjectKey(segments: string[]): ParseResult<string> {
  const parsed = objectKeySchema.safeParse(segments.join("/"));

  if (!parsed.success) {
    return zodFailure(parsed.error, "Invalid object key.");
  }

  return {
    ok: true,
    value: parsed.data
  };
}

export function parseObjectMetadataHeaders(headers: Headers): ParseResult<Record<string, string>> {
  const metadata: Record<string, string> = {};

  for (const [key, value] of headers.entries()) {
    if (key.startsWith("x-n3-meta-")) {
      metadata[key.slice("x-n3-meta-".length).toLowerCase()] = value;
    }
  }

  if (Object.keys(metadata).some((key) => !/^[a-z0-9-]+$/.test(key))) {
    return {
      ok: false,
      code: "bad_request",
      message: "Metadata keys must be lowercase token names."
    };
  }

  const parsed = objectMetadataSchema.safeParse(metadata);

  if (!parsed.success) {
    return zodFailure(parsed.error, "Invalid metadata.");
  }

  return {
    ok: true,
    value: parsed.data
  };
}

export function normalizeContentType(value: string | null) {
  if (!value || value.length > 255 || /[\r\n]/.test(value)) {
    return "application/octet-stream";
  }

  return value;
}

function zodFailure(error: { issues: { message?: string }[] }, fallback: string): ParseResult<never> {
  return {
    ok: false,
    code: "bad_request",
    message: error.issues[0]?.message ?? fallback
  };
}
