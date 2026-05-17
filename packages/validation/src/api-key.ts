import { z } from "zod";

export const apiKeyScopeSchema = z.enum([
  "buckets:read",
  "buckets:write",
  "objects:read",
  "objects:write",
  "objects:delete"
]);

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(64),
  scopes: z.array(apiKeyScopeSchema).min(1).max(5).optional()
});
