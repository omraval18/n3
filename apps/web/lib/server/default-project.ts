import { prisma } from "@repo/database";

export async function ensureDefaultProjectForUser(user: { id: string; name: string }) {
  const existing = await prisma.project.findFirst({
    where: {
      ownerUserId: user.id,
      slug: "default",
      deletedAt: null
    }
  });

  if (existing) {
    return existing;
  }

  return prisma.project.create({
    data: {
      ownerUserId: user.id,
      slug: "default",
      name: `${user.name}'s project`
    }
  });
}
