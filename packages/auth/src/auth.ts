import { prisma } from "@repo/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";

const devSecret = "n3-local-dev-secret-change-me";

export const auth = betterAuth({
  appName: "N3",
  baseURL:
    process.env.BETTER_AUTH_URL ||
    (process.env.NODE_ENV === "development" ? "http://localhost:3000" : undefined),
  basePath: "/api/auth",
  secret:
    process.env.BETTER_AUTH_SECRET ||
    (process.env.NODE_ENV === "development" ? devSecret : undefined),
  database: prismaAdapter(prisma, {
    provider: "postgresql"
  }),
  emailAndPassword: {
    enabled: true
  },
  experimental: {
    joins: true
  },
  advanced: {
    database: {
      generateId: "uuid"
    }
  },
  user: {
    modelName: "User"
  },
  session: {
    modelName: "Session"
  },
  account: {
    modelName: "Account"
  },
  verification: {
    modelName: "Verification"
  }
});
