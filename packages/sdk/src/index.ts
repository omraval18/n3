type FetchLike = typeof fetch;

type N3ClientOptions = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  fetch?: FetchLike;
};

type CreateBucketInput = {
  name: string;
};

type ListObjectsInput = {
  bucketName: string;
  prefix?: string;
  limit?: number;
};

type ObjectKeyInput = {
  bucketName: string;
  key: string;
};

type PutObjectInput = ObjectKeyInput & {
  body: BodyInit;
  contentType?: string;
  metadata?: Record<string, string>;
};

type UpdateObjectMetadataInput = ObjectKeyInput & {
  metadata: Record<string, string>;
};

type ApiErrorBody = {
  code: string;
  message: string;
  requestId: string;
};

export class N3ApiError extends Error {
  readonly code: string;
  readonly requestId?: string;
  readonly status: number;

  constructor(input: { code: string; message: string; requestId?: string; status: number }) {
    super(input.message);
    this.name = "N3ApiError";
    this.code = input.code;
    this.requestId = input.requestId;
    this.status = input.status;
  }
}

export class N3Client {
  private readonly endpoint: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly fetcher: FetchLike;

  constructor(options: N3ClientOptions) {
    if (!options.fetch && typeof fetch === "undefined") {
      throw new Error("A fetch implementation is required in this runtime.");
    }

    this.endpoint = options.endpoint.replace(/\/$/, "");
    this.accessKeyId = options.accessKeyId;
    this.secretAccessKey = options.secretAccessKey;
    this.fetcher = options.fetch ?? fetch;
  }

  async listBuckets() {
    return this.requestJson<{ buckets: unknown[] }>("/api/v1/buckets");
  }

  async createBucket(input: CreateBucketInput) {
    return this.requestJson<{ bucket: unknown }>("/api/v1/buckets", {
      method: "POST",
      json: input
    });
  }

  async listObjects(input: ListObjectsInput) {
    const searchParams = new URLSearchParams();

    if (input.prefix) {
      searchParams.set("prefix", input.prefix);
    }

    if (input.limit) {
      searchParams.set("limit", String(input.limit));
    }

    const suffix = searchParams.size > 0 ? `?${searchParams.toString()}` : "";

    return this.requestJson<{ objects: unknown[] }>(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/objects${suffix}`
    );
  }

  async putObject(input: PutObjectInput) {
    const headers = new Headers();

    if (input.contentType) {
      headers.set("content-type", input.contentType);
    }

    for (const [key, value] of Object.entries(input.metadata ?? {})) {
      headers.set(`x-n3-meta-${key}`, value);
    }

    return this.requestJson<{ object: unknown }>(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/objects/${encodeObjectKey(input.key)}`,
      {
        method: "PUT",
        headers,
        body: input.body
      }
    );
  }

  async getObject(input: ObjectKeyInput) {
    return this.requestRaw(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/objects/${encodeObjectKey(input.key)}`
    );
  }

  async headObject(input: ObjectKeyInput) {
    return this.requestRaw(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/objects/${encodeObjectKey(input.key)}`,
      {
        method: "HEAD"
      }
    );
  }

  async deleteObject(input: ObjectKeyInput) {
    await this.requestRaw(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/objects/${encodeObjectKey(input.key)}`,
      {
        method: "DELETE"
      }
    );
  }

  async getObjectMetadata(input: ObjectKeyInput) {
    return this.requestJson<{ object: unknown }>(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/object-metadata/${encodeObjectKey(input.key)}`
    );
  }

  async updateObjectMetadata(input: UpdateObjectMetadataInput) {
    return this.requestJson<{ object: unknown }>(
      `/api/v1/buckets/${encodeBucketName(input.bucketName)}/object-metadata/${encodeObjectKey(input.key)}`,
      {
        method: "PATCH",
        json: {
          metadata: input.metadata
        }
      }
    );
  }

  private async requestJson<T>(
    path: string,
    options: {
      method?: string;
      headers?: Headers;
      body?: BodyInit;
      json?: unknown;
    } = {}
  ): Promise<T> {
    const response = await this.requestRaw(path, options);
    const payload = (await response.json()) as { data: T };

    return payload.data;
  }

  private async requestRaw(
    path: string,
    options: {
      method?: string;
      headers?: Headers;
      body?: BodyInit;
      json?: unknown;
    } = {}
  ) {
    const headers = new Headers(options.headers);

    headers.set("x-n3-access-key-id", this.accessKeyId);
    headers.set("x-n3-secret-access-key", this.secretAccessKey);

    let body = options.body;

    if (options.json !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.json);
    }

    const response = await this.fetcher(`${this.endpoint}${path}`, {
      method: options.method ?? "GET",
      headers: Object.fromEntries(headers.entries()),
      body
    });

    if (!response.ok) {
      await throwApiError(response);
    }

    return response;
  }
}

async function throwApiError(response: Response): Promise<never> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const payload = (await response.json()) as { error?: ApiErrorBody };

    if (payload.error) {
      throw new N3ApiError({
        ...payload.error,
        status: response.status
      });
    }
  }

  throw new N3ApiError({
    code: "unknown_error",
    message: response.statusText || "Request failed.",
    status: response.status
  });
}

function encodeBucketName(bucketName: string) {
  return encodeURIComponent(bucketName);
}

function encodeObjectKey(key: string) {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}
