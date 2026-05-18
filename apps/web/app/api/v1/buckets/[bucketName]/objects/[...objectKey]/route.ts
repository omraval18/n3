import { createRequestId, jsonError } from "@/lib/api-response";
import {
  normalizeContentType,
  parseObjectMetadataHeaders,
  parseValidatedBucketName,
  parseValidatedObjectKey
} from "@/lib/server/api-input";
import { MaxObjectSizeExceededError } from "@/lib/server/object-body";
import {
  deleteObject,
  getObject,
  headObject,
  putObject
} from "@/lib/server/objects";
import { requireApiKeyProjectContext } from "@/lib/server/request-context";
import { StorageObjectNotFoundError } from "@repo/storage-core";
import { Readable } from "node:stream";

export async function PUT(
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

  const params = await context.params;
  const bucketName = parseValidatedBucketName(params.bucketName);
  const objectKey = parseValidatedObjectKey(params.objectKey);
  const metadata = parseObjectMetadataHeaders(request.headers);

  if (!bucketName.ok) {
    return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
  }

  if (!objectKey.ok) {
    return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
  }

  if (!metadata.ok) {
    return jsonError({ code: metadata.code, message: metadata.message, requestId }, 400);
  }

  try {
    const object = await putObject({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value,
      body: request.body ?? new Uint8Array(),
      contentType: normalizeContentType(request.headers.get("content-type")),
      metadata: metadata.value,
      actor: {
        type: "API_KEY",
        id: projectContext.apiKey.id
      }
    });

    return Response.json({ data: { object } }, { status: 201 });
  } catch (error) {
    if (error instanceof StorageObjectNotFoundError) {
      return jsonError(
        { code: "bucket_not_found", message: "Bucket not found.", requestId },
        404
      );
    }

    if (error instanceof MaxObjectSizeExceededError) {
      return jsonError(
        { code: "payload_too_large", message: error.message, requestId },
        413
      );
    }

    return jsonError(
      { code: "bad_request", message: "Failed to store object.", requestId },
      400
    );
  }
}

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

  const params = await context.params;
  const bucketName = parseValidatedBucketName(params.bucketName);
  const objectKey = parseValidatedObjectKey(params.objectKey);

  if (!bucketName.ok) {
    return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
  }

  if (!objectKey.ok) {
    return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
  }

  try {
    const result = await getObject({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value
    });

    return new Response(Readable.toWeb(result.stored.stream) as BodyInit, {
      status: 200,
      headers: {
        "content-type": result.contentType,
        "content-length": String(result.object.contentLength),
        etag: result.object.etag
      }
    });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}

export async function HEAD(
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

  const params = await context.params;
  const bucketName = parseValidatedBucketName(params.bucketName);
  const objectKey = parseValidatedObjectKey(params.objectKey);

  if (!bucketName.ok) {
    return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
  }

  if (!objectKey.ok) {
    return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
  }

  try {
    const object = await headObject({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value
    });

    return new Response(null, {
      status: 200,
      headers: {
        "content-type": object.contentType,
        "content-length": String(object.contentLength),
        etag: object.etag
      }
    });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ bucketName: string; objectKey: string[] }> }
) {
  const requestId = createRequestId();
  const projectContext = await requireApiKeyProjectContext(request, "objects:delete");

  if (!projectContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  if (projectContext === "forbidden") {
    return jsonError({ code: "forbidden", message: "Not allowed.", requestId }, 403);
  }

  const params = await context.params;
  const bucketName = parseValidatedBucketName(params.bucketName);
  const objectKey = parseValidatedObjectKey(params.objectKey);

  if (!bucketName.ok) {
    return jsonError({ code: bucketName.code, message: bucketName.message, requestId }, 400);
  }

  if (!objectKey.ok) {
    return jsonError({ code: objectKey.code, message: objectKey.message, requestId }, 400);
  }

  try {
    await deleteObject({
      projectId: projectContext.project.id,
      bucketName: bucketName.value,
      objectKey: objectKey.value,
      actor: {
        type: "API_KEY",
        id: projectContext.apiKey.id
      }
    });

    return new Response(null, { status: 204 });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}
