import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { parseValidatedBucketName } from "@/lib/server/api-input";
import { deleteBucket, getBucket, serializeBucket } from "@/lib/server/buckets";
import { requireApiKeyProjectContext } from "@/lib/server/request-context";

export async function GET(
  request: Request,
  context: { params: Promise<{ bucketName: string }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireApiKeyProjectContext(request, "buckets:read");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const params = parseValidatedBucketName((await context.params).bucketName);

  if (!params.ok) {
    return jsonError({ code: params.code, message: params.message, requestId }, 400);
  }

  const bucket = await getBucket(projectContext.project.id, params.value);

  if (!bucket) {
    return jsonError(
      { code: "bucket_not_found", message: "Bucket not found.", requestId },
      404
    );
  }

  return jsonData({ bucket: serializeBucket(bucket) });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ bucketName: string }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireApiKeyProjectContext(request, "buckets:write");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const params = parseValidatedBucketName((await context.params).bucketName);

  if (!params.ok) {
    return jsonError({ code: params.code, message: params.message, requestId }, 400);
  }

  const result = await deleteBucket(projectContext.project.id, params.value);

  if (!result.deleted && result.reason === "not_found") {
    return jsonError(
      { code: "bucket_not_found", message: "Bucket not found.", requestId },
      404
    );
  }

  if (!result.deleted && result.reason === "not_empty") {
    return jsonError(
      { code: "bucket_conflict", message: "Bucket is not empty.", requestId },
      409
    );
  }

  return new Response(null, { status: 204 });
}
