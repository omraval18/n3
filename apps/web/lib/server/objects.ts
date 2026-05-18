import {
  prisma,
  type ObjectVersion,
  type StorageObject
} from "@repo/database";
import { StorageObjectNotFoundError } from "@repo/storage-core";
import type { StorageBody } from "@repo/storage-core";
import { enforceMaxObjectSize } from "./object-body";
import { storageAdapter } from "./storage-adapter";

type MutationActor = {
  type: "USER" | "API_KEY";
  id?: string;
};

export async function listObjects(input: {
  projectId: string;
  bucketName: string;
  prefix?: string;
  limit: number;
}) {
  const bucket = await getBucketOrThrow(input.projectId, input.bucketName);
  const objects = await prisma.storageObject.findMany({
    where: {
      bucketId: bucket.id,
      deletedAt: null,
      key: input.prefix ? { startsWith: input.prefix } : undefined
    },
    include: {
      currentVersion: true
    },
    orderBy: {
      key: "asc"
    },
    take: input.limit
  });

  return objects.map(serializeObjectSummary);
}

export async function putObject(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
  body: StorageBody;
  contentType: string;
  metadata: Record<string, string>;
  actor: MutationActor;
}) {
  const bucket = await getBucketOrThrow(input.projectId, input.bucketName);
  const existingObject = await prisma.storageObject.findFirst({
    where: {
      bucketId: bucket.id,
      key: input.objectKey
    }
  });

  const objectId = existingObject?.id ?? crypto.randomUUID();
  const objectVersionId = crypto.randomUUID();
  const stored = await storageAdapter.putObject({
    projectId: input.projectId,
    bucketId: bucket.id,
    objectVersionId,
    body: enforceMaxObjectSize(input.body)
  });

  const now = new Date();

  const object = await prisma.$transaction(async (tx) => {
    const storageObject = existingObject
      ? await tx.storageObject.update({
          where: { id: existingObject.id },
          data: { deletedAt: null }
        })
      : await tx.storageObject.create({
          data: {
            id: objectId,
            bucketId: bucket.id,
            key: input.objectKey
          }
        });

    await tx.objectVersion.create({
      data: {
        id: objectVersionId,
        objectId: storageObject.id,
        storageBackend: "FILESYSTEM",
        storageKey: stored.storageKey,
        etag: stored.etag,
        contentType: input.contentType,
        contentLength: BigInt(stored.contentLength),
        checksumSha256: stored.checksumSha256,
        metadata: input.metadata,
        createdAt: now
      }
    });

    const updated = await tx.storageObject.update({
      where: { id: storageObject.id },
      data: {
        currentVersionId: objectVersionId,
        updatedAt: now,
        deletedAt: null
      },
      include: {
        currentVersion: true
      }
    });

    await tx.objectEvent.create({
      data: {
        projectId: input.projectId,
        bucketId: bucket.id,
        objectId: storageObject.id,
        actorType: input.actor.type,
        actorId: input.actor.id,
        eventType: existingObject?.deletedAt ? "OBJECT_CREATED" : existingObject ? "OBJECT_UPDATED" : "OBJECT_CREATED",
        details: {
          key: input.objectKey,
          versionId: objectVersionId
        }
      }
    });

    return updated;
  });

  return serializeObjectSummary(object);
}

export async function getObject(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
}) {
  const object = await getCurrentObject(input.projectId, input.bucketName, input.objectKey);
  const currentVersion = object.currentVersion;

  if (!currentVersion) {
    throw new StorageObjectNotFoundError(object.key);
  }

  const stored = await storageAdapter.getObject({
    projectId: input.projectId,
    bucketId: object.bucketId,
    objectVersionId: currentVersion.id
  });

  return {
    object: serializeObjectSummary(object),
    stored,
    contentType: currentVersion.contentType
  };
}

export async function headObject(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
}) {
  const object = await getCurrentObject(input.projectId, input.bucketName, input.objectKey);
  const currentVersion = object.currentVersion;

  if (!currentVersion) {
    throw new StorageObjectNotFoundError(object.key);
  }

  return serializeObjectSummary(object);
}

export async function deleteObject(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
  actor: MutationActor;
}) {
  const object = await getCurrentObject(input.projectId, input.bucketName, input.objectKey);
  const currentVersion = object.currentVersion;

  if (!currentVersion) {
    throw new StorageObjectNotFoundError(object.key);
  }

  await storageAdapter.deleteObject({
    projectId: input.projectId,
    bucketId: object.bucketId,
    objectVersionId: currentVersion.id
  });

  await prisma.$transaction(async (tx) => {
    await tx.storageObject.update({
      where: { id: object.id },
      data: {
        currentVersionId: null,
        deletedAt: new Date()
      }
    });
    await tx.objectVersion.update({
      where: { id: currentVersion.id },
      data: {
        deletedAt: new Date()
      }
    });
    await tx.objectEvent.create({
      data: {
        projectId: input.projectId,
        bucketId: object.bucketId,
        objectId: object.id,
        actorType: input.actor.type,
        actorId: input.actor.id,
        eventType: "OBJECT_DELETED",
        details: {
          key: input.objectKey,
          versionId: currentVersion.id
        }
      }
    });
  });
}

export async function getObjectMetadata(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
}) {
  const object = await getCurrentObject(input.projectId, input.bucketName, input.objectKey);

  return serializeObjectSummary(object);
}

export async function updateObjectMetadata(input: {
  projectId: string;
  bucketName: string;
  objectKey: string;
  metadata: Record<string, string>;
  actor: MutationActor;
}) {
  const object = await getCurrentObject(input.projectId, input.bucketName, input.objectKey);
  const currentVersion = object.currentVersion;

  if (!currentVersion) {
    throw new StorageObjectNotFoundError(object.key);
  }

  await prisma.$transaction(async (tx) => {
    await tx.objectVersion.update({
      where: { id: currentVersion.id },
      data: {
        metadata: input.metadata
      }
    });

    await tx.objectEvent.create({
      data: {
        projectId: input.projectId,
        bucketId: object.bucketId,
        objectId: object.id,
        actorType: input.actor.type,
        actorId: input.actor.id,
        eventType: "OBJECT_METADATA_UPDATED",
        details: {
          key: input.objectKey,
          versionId: currentVersion.id
        }
      }
    });
  });

  return getObjectMetadata(input);
}

async function getBucketOrThrow(projectId: string, bucketName: string) {
  const bucket = await prisma.bucket.findFirst({
    where: {
      projectId,
      name: bucketName,
      deletedAt: null
    }
  });

  if (!bucket) {
    throw new StorageObjectNotFoundError(bucketName);
  }

  return bucket;
}

async function getCurrentObject(projectId: string, bucketName: string, objectKey: string) {
  const bucket = await getBucketOrThrow(projectId, bucketName);
  const object = await prisma.storageObject.findFirst({
    where: {
      bucketId: bucket.id,
      key: objectKey,
      deletedAt: null
    },
    include: {
      currentVersion: true
    }
  });

  if (!object) {
    throw new StorageObjectNotFoundError(objectKey);
  }

  return object;
}

function serializeObjectSummary(
  object: StorageObject & { currentVersion: ObjectVersion | null }
) {
  return {
    id: object.id,
    key: object.key,
    contentType: object.currentVersion?.contentType ?? "application/octet-stream",
    contentLength: Number(object.currentVersion?.contentLength ?? 0n),
    etag: object.currentVersion?.etag ?? "",
    checksumSha256: object.currentVersion?.checksumSha256 ?? null,
    metadata: (object.currentVersion?.metadata ?? {}) as Record<string, string>,
    lastModified: object.currentVersion?.createdAt ?? object.updatedAt
  };
}
