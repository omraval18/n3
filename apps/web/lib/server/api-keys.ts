import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { prisma, type ApiKey } from "@repo/database";

const defaultScopes = [
  "buckets:read",
  "buckets:write",
  "objects:read",
  "objects:write",
  "objects:delete"
] as const;

type ApiKeyScope = (typeof defaultScopes)[number];

function createAccessKeyId() {
  return `n3_live_${randomBytes(12).toString("hex")}`;
}

function createSecretAccessKey() {
  return `n3s_${randomBytes(24).toString("base64url")}`;
}

function hashSecret(secret: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(secret, salt, 64).toString("hex");

  return `${salt}:${hash}`;
}

function verifySecret(secret: string, storedHash: string) {
  const [salt, hash] = storedHash.split(":");

  if (!salt || !hash) {
    return false;
  }

  const secretHash = scryptSync(secret, salt, 64);
  const storedBuffer = Buffer.from(hash, "hex");

  return timingSafeEqual(secretHash, storedBuffer);
}

export async function createApiKey(input: {
  projectId: string;
  name: string;
  scopes?: ApiKeyScope[];
}) {
  const accessKeyId = createAccessKeyId();
  const secretAccessKey = createSecretAccessKey();
  const secretKeyHash = hashSecret(secretAccessKey);

  const apiKey = await prisma.apiKey.create({
    data: {
      projectId: input.projectId,
      name: input.name,
      accessKeyId,
      secretKeyHash,
      secretKeyPrefix: secretAccessKey.slice(0, 8),
      scopes: input.scopes ?? [...defaultScopes]
    }
  });

  return {
    apiKey,
    secretAccessKey
  };
}

export async function listApiKeys(projectId: string) {
  return prisma.apiKey.findMany({
    where: {
      projectId
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function revokeApiKey(projectId: string, apiKeyId: string) {
  return prisma.apiKey.updateMany({
    where: {
      id: apiKeyId,
      projectId,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });
}

export async function authenticateApiKey(headers: Headers) {
  const accessKeyId = headers.get("x-n3-access-key-id");
  const secretAccessKey = headers.get("x-n3-secret-access-key");

  if (!accessKeyId || !secretAccessKey) {
    return null;
  }

  const apiKey = await prisma.apiKey.findUnique({
    where: {
      accessKeyId
    },
    include: {
      project: true
    }
  });

  if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt <= new Date())) {
    return null;
  }

  if (!verifySecret(secretAccessKey, apiKey.secretKeyHash)) {
    return null;
  }

  await prisma.apiKey.update({
    where: {
      id: apiKey.id
    },
    data: {
      lastUsedAt: new Date()
    }
  });

  return apiKey;
}

export function apiKeyHasScope(apiKey: ApiKey, scope: ApiKeyScope) {
  const scopes = Array.isArray(apiKey.scopes) ? apiKey.scopes : [];

  return scopes.includes(scope);
}

export function serializeApiKey(apiKey: ApiKey) {
  return {
    id: apiKey.id,
    name: apiKey.name,
    accessKeyId: apiKey.accessKeyId,
    secretKeyPreview: `${apiKey.secretKeyPrefix}...`,
    scopes: apiKey.scopes,
    lastUsedAt: apiKey.lastUsedAt,
    expiresAt: apiKey.expiresAt,
    revokedAt: apiKey.revokedAt,
    createdAt: apiKey.createdAt
  };
}
