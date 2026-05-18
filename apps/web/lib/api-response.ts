type ErrorCode =
  | "bad_request"
  | "bucket_conflict"
  | "bucket_not_found"
  | "forbidden"
  | "internal_error"
  | "invalid_api_key"
  | "not_found"
  | "payload_too_large"
  | "unauthorized";

type ErrorBody = {
  code: ErrorCode;
  message: string;
  requestId: string;
};

export function createRequestId() {
  return crypto.randomUUID();
}

export function jsonData<T>(data: T, status = 200) {
  return Response.json({ data }, { status });
}

export function jsonError(body: ErrorBody, status: number) {
  return Response.json({ error: body }, { status });
}
