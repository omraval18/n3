import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { parseJsonBody } from "@/lib/server/api-input";
import {
  createApiKey,
  listApiKeys,
  serializeApiKey
} from "@/lib/server/api-keys";
import { requireSessionProject } from "@/lib/server/request-context";
import { createApiKeySchema } from "@repo/validation";

export async function GET(request: Request) {
  const requestId = createRequestId();
  const context = await requireSessionProject(request);

  if (!context) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  const apiKeys = await listApiKeys(context.project.id);

  return jsonData({
    apiKeys: apiKeys.map(serializeApiKey)
  });
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  const context = await requireSessionProject(request);

  if (!context) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  const body = await parseJsonBody(request);

  if (!body.ok) {
    return jsonError({ code: body.code, message: body.message, requestId }, 400);
  }

  const payload = createApiKeySchema.safeParse(body.value);

  if (!payload.success) {
    return jsonError(
      { code: "bad_request", message: payload.error.issues[0]?.message ?? "Invalid request.", requestId },
      400
    );
  }

  const result = await createApiKey({
    projectId: context.project.id,
    name: payload.data.name,
    scopes: payload.data.scopes,
    actorUserId: context.user.id
  });

  return jsonData(
    {
      apiKey: serializeApiKey(result.apiKey),
      secretAccessKey: result.secretAccessKey
    },
    201
  );
}
