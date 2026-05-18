import { describe, expect, it } from "vitest";
import {
  parseJsonBody,
  parseObjectMetadataHeaders,
  parseValidatedBucketName,
  parseValidatedObjectKey
} from "../lib/server/api-input";

describe("api input parsing", () => {
  it("returns a bad_request result for malformed JSON", async () => {
    const result = await parseJsonBody(new Request("http://n3.test", {
      method: "POST",
      body: "{bad json",
      headers: {
        "content-type": "application/json"
      }
    }));

    expect(result).toEqual({
      ok: false,
      code: "bad_request",
      message: "Invalid JSON request body."
    });
  });

  it("validates bucket names before service calls", () => {
    const result = parseValidatedBucketName("Invalid_Name");

    expect(result.ok).toBe(false);
  });

  it("validates catch-all object keys before service calls", () => {
    const result = parseValidatedObjectKey(["users", "..", "avatar.png"]);

    expect(result).toEqual({
      ok: false,
      code: "bad_request",
      message: "Object keys cannot contain traversal segments."
    });
  });

  it("normalizes and validates upload metadata headers", () => {
    const headers = new Headers({
      "x-n3-meta-owner": "user_123",
      "x-n3-meta-Bad_Key": "bad"
    });

    const result = parseObjectMetadataHeaders(headers);

    expect(result).toEqual({
      ok: false,
      code: "bad_request",
      message: "Metadata keys must be lowercase token names."
    });
  });
});
