import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
const authenticateApiKey = vi.fn();

vi.mock("@repo/auth/server", () => ({
  auth: {
    api: {
      getSession
    }
  }
}));

vi.mock("../lib/server/api-keys", () => ({
  authenticateApiKey,
  apiKeyHasScope: (apiKey: { scopes: string[] }, scope: string) => apiKey.scopes.includes(scope)
}));

vi.mock("../lib/server/default-project", () => ({
  ensureDefaultProjectForUser: vi.fn(async () => ({
    id: "project_session",
    ownerUserId: "user_123",
    slug: "default",
    name: "Default"
  }))
}));

describe("request context", () => {
  beforeEach(() => {
    getSession.mockReset();
    authenticateApiKey.mockReset();
  });

  it("does not allow dashboard sessions for machine API context", async () => {
    const { requireApiKeyProjectContext } = await import("../lib/server/request-context");
    getSession.mockResolvedValue({
      user: {
        id: "user_123",
        name: "Ada",
        email: "ada@example.com"
      }
    });
    authenticateApiKey.mockResolvedValue(null);

    const result = await requireApiKeyProjectContext(
      new Request("http://n3.test/api/v1/buckets"),
      "buckets:read"
    );

    expect(result).toBeNull();
    expect(getSession).not.toHaveBeenCalled();
  });

  it("returns forbidden when an API key lacks the requested scope", async () => {
    const { requireApiKeyProjectContext } = await import("../lib/server/request-context");
    authenticateApiKey.mockResolvedValue({
      id: "api_key_123",
      scopes: ["buckets:read"],
      project: {
        id: "project_123"
      }
    });

    const result = await requireApiKeyProjectContext(
      new Request("http://n3.test/api/v1/buckets"),
      "objects:write"
    );

    expect(result).toBe("forbidden");
  });
});
