import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import {
  parseJsonBody,
  parseValidatedBucketName,
  parseValidatedObjectKey
} from "@/lib/server/api-input";
import {
  getObjectMetadata,
  updateObjectMetadata
} from "@/lib/server/objects";
import { requireApiKeyProjectContext } from "@/lib/server/request-context";
import { updateObjectMetadataSchema } from "@repo/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ bucketName: string; objectKey: string[] }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireApiKeyProjectContext(request, "objects:read");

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
    const bucketName = parseValidatedBucketName(params.bucketName);
    const objectKey = parseValidatedObjectKey(params.objectKey);

    if (!bucketName.ok) {
      return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
    }

    if (!objectKey.ok) {
      return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
    }

    const object = await getObjectMetadata({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value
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
  const projectContext = await requireApiKeyProjectContext(request, "objects:write");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const body = await parseJsonBody(request);

  if (!body.ok) {
    return jsonError({ code: body.code, message: body.message, requestId }, 400);
  }

  const payload = updateObjectMetadataSchema.safeParse(body.value);

  if (!payload.success) {
    return jsonError(
      { code: "bad_request", message: payload.error.issues[0]?.message ?? "Invalid metadata.", requestId },
      400
    );
  }

  try {
    const params = await context.params;
    const bucketName = parseValidatedBucketName(params.bucketName);
    const objectKey = parseValidatedObjectKey(params.objectKey);

    if (!bucketName.ok) {
      return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
    }

    if (!objectKey.ok) {
      return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
    }

    const object = await updateObjectMetadata({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value,
      metadata: payload.data.metadata,
      actor: {
        type: "API_KEY",
        id: projectContext.apiKey.id
      }
    });

    return jsonData({ object });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}
