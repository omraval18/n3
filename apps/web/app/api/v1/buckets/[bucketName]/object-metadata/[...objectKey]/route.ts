import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import {
  getObjectMetadata,
  updateObjectMetadata
} from "@/lib/server/objects";
import { requireProjectContext } from "@/lib/server/request-context";
import { objectKeySchema, updateObjectMetadataSchema } from "@repo/validation";

function parseObjectKey(segments: string[]) {
  return objectKeySchema.parse(segments.join("/"));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ bucketName: string; objectKey: string[] }> }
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

  try {
    const params = await context.params;
    const object = await getObjectMetadata({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey)
    });

    return jsonData({ object });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ bucketName: string; objectKey: string[] }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireProjectContext(request, "objects:write");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const payload = updateObjectMetadataSchema.safeParse(await request.json());

  if (!payload.success) {
    return jsonError(
      { code: "bad_request", message: payload.error.issues[0]?.message ?? "Invalid metadata.", requestId },
      400
    );
  }

  try {
    const params = await context.params;
    const object = await updateObjectMetadata({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey),
      metadata: payload.data.metadata
    });

    return jsonData({ object });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}
