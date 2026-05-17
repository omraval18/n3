import { prisma } from "@repo/database";

export async function listBuckets(projectId: string) {
  return prisma.bucket.findMany({
    where: {
      projectId,
      deletedAt: null
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function createBucket(projectId: string, name: string) {
  return prisma.bucket.create({
    data: {
      projectId,
      name
    }
  });
}

export async function getBucket(projectId: string, name: string) {
  return prisma.bucket.findFirst({
    where: {
      projectId,
      name,
      deletedAt: null
    }
  });
}

export async function deleteBucket(projectId: string, name: string) {
  const bucket = await getBucket(projectId, name);

  if (!bucket) {
    return { deleted: false, reason: "not_found" as const };
  }

  const objectCount = await prisma.storageObject.count({
    where: {
      bucketId: bucket.id,
      deletedAt: null
    }
  });

  if (objectCount > 0) {
    return { deleted: false, reason: "not_empty" as const };
  }

  await prisma.bucket.delete({
    where: {
      id: bucket.id
    }
  });

  return { deleted: true as const };
}

export function serializeBucket(bucket: {
  id: string;
  name: string;
  region: string;
  visibility: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: bucket.id,
    name: bucket.name,
    region: bucket.region,
    visibility: bucket.visibility.toLowerCase(),
    createdAt: bucket.createdAt,
    updatedAt: bucket.updatedAt
  };
}
