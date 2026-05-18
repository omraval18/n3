"use client";

export type BucketRecord = {
  id: string;
  name: string;
  region: string;
  visibility: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ApiKeyRecord = {
  id: string;
  name: string;
  accessKeyId: string;
  secretKeyPreview: string;
  scopes: string[];
  createdAt: string;
  revokedAt: string | null;
};

export type ObjectRecord = {
  id: string;
  key: string;
  contentType: string;
  contentLength: number;
  etag: string;
  checksumSha256: string | null;
  metadata: Record<string, string>;
  lastModified: string;
};

type ApiErrorEnvelope = {
  error?: {
    message: string;
  };
};

export function encodeObjectKey(key: string) {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorEnvelope;
    throw new Error(payload.error?.message ?? "Request failed.");
  }

  const payload = (await response.json()) as { data: T };
  return payload.data;
}

export function formatBytes(value: number) {
  if (value === 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** index;

  return `${amount >= 10 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
}

export function formatDate(value?: string) {
  if (!value) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}
