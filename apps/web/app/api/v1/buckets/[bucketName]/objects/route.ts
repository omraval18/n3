import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { listObjects } from "@/lib/server/objects";
import { requireProjectContext } from "@/lib/server/request-context";
import { listObjectsQuerySchema } from "@repo/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ bucketName: string }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireProjectContext(request, "objects:read");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const query = listObjectsQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries())
  );

  if (!query.success) {
    return jsonError(
      { code: "bad_request", message: query.error.issues[0]?.message ?? "Invalid query.", requestId },
      400
    );
  }

  try {
    const objects = await listObjects({
      projectId: projectContext.project.id,
      bucketName: (await context.params).bucketName,
      prefix: query.data.prefix,
      limit: query.data.limit
    });

    return jsonData({ objects });
  } catch {
    return jsonError(
      { code: "bucket_not_found", message: "Bucket not found.", requestId },
      404
    );
  }
}
