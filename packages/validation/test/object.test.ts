import { describe, expect, it } from "vitest";
import { listObjectsQuerySchema, objectMetadataSchema } from "../src/object";

describe("object validation", () => {
  it("rejects reserved system metadata keys", () => {
    const result = objectMetadataSchema.safeParse({
      etag: "user-value"
    });

    expect(result.success).toBe(false);
  });

  it("rejects metadata over the serialized size limit", () => {
    const result = objectMetadataSchema.safeParse({
      owner: "x".repeat(2048)
    });

    expect(result.success).toBe(false);
  });

  it("rejects traversal segments in list prefixes", () => {
    const result = listObjectsQuerySchema.safeParse({
      prefix: "users/../secrets"
    });

    expect(result.success).toBe(false);
  });
});
