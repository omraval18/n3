import { describe, expect, it, vi } from "vitest";
import { N3ApiError, N3Client } from "../src";

describe("N3Client", () => {
  it("sends machine-auth headers and JSON payloads for bucket creation", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ data: { bucket: { name: "photos" } } })));
    const client = new N3Client({
      endpoint: "http://localhost:3000",
      accessKeyId: "key_123",
      secretAccessKey: "secret_123",
      fetch: fetcher
    });

    await client.createBucket({ name: "photos" });

    expect(fetcher).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/buckets",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "content-type": "application/json",
          "x-n3-access-key-id": "key_123",
          "x-n3-secret-access-key": "secret_123"
        }),
        body: JSON.stringify({ name: "photos" })
      })
    );
  });

  it("turns API error envelopes into typed SDK errors", async () => {
    const fetcher = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "not_found",
            message: "Object not found.",
            requestId: "req_123"
          }
        }),
        {
          status: 404,
          headers: {
            "content-type": "application/json"
          }
        }
      )
    );
    const client = new N3Client({
      endpoint: "http://localhost:3000",
      accessKeyId: "key_123",
      secretAccessKey: "secret_123",
      fetch: fetcher
    });

    await expect(
      client.getObjectMetadata({ bucketName: "photos", key: "docs/readme.txt" })
    ).rejects.toEqual(
      expect.objectContaining({
        code: "not_found",
        message: "Object not found.",
        requestId: "req_123",
        status: 404
      })
    );
  });
});
