import { describe, expect, it } from "vitest";
import { MaxObjectSizeExceededError, enforceMaxObjectSize } from "../lib/server/object-body";

async function readAll(body: AsyncIterable<Uint8Array>) {
  const chunks: Uint8Array[] = [];

  for await (const chunk of body) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

describe("object body limits", () => {
  it("allows bodies at the configured byte limit", async () => {
    const body = enforceMaxObjectSize(Buffer.from("hello"), 5);

    await expect(readAll(body as AsyncIterable<Uint8Array>)).resolves.toEqual(Buffer.from("hello"));
  });

  it("rejects bodies that exceed the configured byte limit while streaming", async () => {
    async function* source() {
      yield Buffer.from("hello");
      yield Buffer.from("!");
    }

    const body = enforceMaxObjectSize(source(), 5);

    await expect(readAll(body as AsyncIterable<Uint8Array>)).rejects.toBeInstanceOf(
      MaxObjectSizeExceededError
    );
  });
});
