import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { parseJsonBody } from "@/lib/server/api-input";
import { createBucket, listBuckets, serializeBucket } from "@/lib/server/buckets";
import { requireApiKeyProjectContext } from "@/lib/server/request-context";
import { createBucketSchema } from "@repo/validation";

export async function GET(request: Request) {
  const requestId = createRequestId();
  const context = await requireApiKeyProjectContext(request, "buckets:read");

  if (!context) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (context === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const buckets = await listBuckets(context.project.id);

  return jsonData({
    buckets: buckets.map(serializeBucket)
  });
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  const context = await requireApiKeyProjectContext(request, "buckets:write");

  if (!context) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (context === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const body = await parseJsonBody(request);

  if (!body.ok) {
    return jsonError({ code: body.code, message: body.message, requestId }, 400);
  }

  const payload = createBucketSchema.safeParse(body.value);

  if (!payload.success) {
    return jsonError(
      { code: "bad_request", message: payload.error.issues[0]?.message ?? "Invalid request.", requestId },
      400
    );
  }

  try {
    const bucket = await createBucket(context.project.id, payload.data.name);
    return jsonData({ bucket: serializeBucket(bucket) }, 201);
  } catch (error: unknown) {
    if (isPrismaUniqueConstraintError(error)) {
      return jsonError(
        { code: "bucket_conflict", message: "Bucket already exists.", requestId },
        409
      );
    }

    throw error;
  }
}

function isPrismaUniqueConstraintError(error: unknown): error is { code: "P2002" } {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
