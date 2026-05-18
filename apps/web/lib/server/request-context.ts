import { auth } from "@repo/auth/server";
import { type ApiKey, type Project } from "@repo/database";
import { authenticateApiKey, apiKeyHasScope } from "./api-keys";
import { ensureDefaultProjectForUser } from "./default-project";

type SessionActor = {
  type: "session";
  user: {
    id: string;
    name: string;
    email: string;
  };
  project: Project;
};

type ApiKeyActor = {
  type: "api_key";
  apiKey: ApiKey;
  project: Project;
};

export type RequestProjectContext = SessionActor | ApiKeyActor;
type ApiKeyScope = "buckets:read" | "buckets:write" | "objects:read" | "objects:write" | "objects:delete";

export async function requireSessionProject(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  if (!session) {
    return null;
  }

  const project = await ensureDefaultProjectForUser({
    id: session.user.id,
    name: session.user.name
  });

  return {
    type: "session" as const,
    user: session.user,
    project
  };
}

export async function requireProjectContext(
  request: Request,
  scope?: ApiKeyScope
) {
  const sessionContext = await requireSessionProject(request);

  if (sessionContext) {
    return sessionContext;
  }

  const apiKey = await authenticateApiKey(request.headers);

  if (!apiKey) {
    return null;
  }

  if (scope && !apiKeyHasScope(apiKey, scope)) {
    return "forbidden" as const;
  }

  return {
    type: "api_key" as const,
    apiKey,
    project: apiKey.project
  };
}

export async function requireApiKeyProjectContext(request: Request, scope?: ApiKeyScope) {
  const apiKey = await authenticateApiKey(request.headers);

  if (!apiKey) {
    return null;
  }

  if (scope && !apiKeyHasScope(apiKey, scope)) {
    return "forbidden" as const;
  }

  return {
    type: "api_key" as const,
    apiKey,
    project: apiKey.project
  };
}
