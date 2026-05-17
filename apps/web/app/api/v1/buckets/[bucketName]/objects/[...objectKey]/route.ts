import { createRequestId, jsonError } from "@/lib/api-response";
import {
  deleteObject,
  getObject,
  headObject,
  putObject
} from "@/lib/server/objects";
import { requireProjectContext } from "@/lib/server/request-context";
import { StorageObjectNotFoundError } from "@repo/storage-core";
import { objectKeySchema } from "@repo/validation";
import { Readable } from "node:stream";

function parseObjectKey(segments: string[]) {
  return objectKeySchema.parse(segments.join("/"));
}

function extractMetadata(headers: Headers) {
  const metadata: Record<string, string> = {};

  for (const [key, value] of headers.entries()) {
    if (key.startsWith("x-n3-meta-")) {
      metadata[key.replace("x-n3-meta-", "")] = value;
    }
  }

  return metadata;
}

export async function PUT(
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

  const params = await context.params;

  try {
    const object = await putObject({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey),
      body: request.body ?? new Uint8Array(),
      contentType: request.headers.get("content-type") ?? "application/octet-stream",
      metadata: extractMetadata(request.headers)
    });

    return Response.json({ data: { object } }, { status: 201 });
  } catch (error) {
    if (error instanceof StorageObjectNotFoundError) {
      return jsonError(
        { code: "bucket_not_found", message: "Bucket not found.", requestId },
        404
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

  const params = await context.params;

  try {
    const result = await getObject({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey)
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

  const params = await context.params;

  try {
    const object = await headObject({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey)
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
  const projectContext = await requireProjectContext(request, "objects:delete");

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

  try {
    await deleteObject({
      projectId: projectContext.project.id,
      bucketName: params.bucketName,
      objectKey: parseObjectKey(params.objectKey)
    });

    return new Response(null, { status: 204 });
  } catch {
    return jsonError(
      { code: "not_found", message: "Object not found.", requestId },
      404
    );
  }
}
