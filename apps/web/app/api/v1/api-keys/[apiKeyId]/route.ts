import { createRequestId, jsonData, jsonError } from "@/lib/api-response";
import { revokeApiKey } from "@/lib/server/api-keys";
import { requireSessionProject } from "@/lib/server/request-context";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ apiKeyId: string }> }
) {
  const requestId = createRequestId();
  const sessionContext = await requireSessionProject(request);

  if (!sessionContext) {
    return jsonError(
      { code: "unauthorized", message: "Authentication required.", requestId },
      401
    );
  }

  const { apiKeyId } = await context.params;
  const result = await revokeApiKey({
    projectId: sessionContext.project.id,
    apiKeyId,
    actorUserId: sessionContext.user.id
  });

  if (result.count === 0) {
    return jsonError(
      { code: "not_found", message: "API key not found.", requestId },
      404
    );
  }

  return jsonData({ revoked: true });
}
