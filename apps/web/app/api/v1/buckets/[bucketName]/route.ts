import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { deleteBucket, getBucket, serializeBucket } from "@/lib/server/buckets";
import { requireProjectContext } from "@/lib/server/request-context";
import { bucketNameSchema } from "@repo/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ bucketName: string }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireProjectContext(request, "buckets:read");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const params = bucketNameSchema.safeParse((await context.params).bucketName);

  if (!params.success) {
    return jsonError(
      { code: "bad_request", message: params.error.issues[0]?.message ?? "Invalid bucket.", requestId },
      400
    );
  }

  const bucket = await getBucket(projectContext.project.id, params.data);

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
  const projectContext = await requireProjectContext(request, "buckets:write");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const params = bucketNameSchema.safeParse((await context.params).bucketName);

  if (!params.success) {
    return jsonError(
      { code: "bad_request", message: params.error.issues[0]?.message ?? "Invalid bucket.", requestId },
      400
    );
  }

  const result = await deleteBucket(projectContext.project.id, params.data);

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
