import { prisma } from "@repo/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";

const devSecret = "n3_dev_x7MNh5v6Kk3q9Wz2Qp8Rt4Yb6Lc1Sa0Df9Gh2Jm5Uv";
const isStrictProductionEnvironment =
  process.env.NODE_ENV === "production" &&
  (process.env.CI === "true" || Boolean(process.env.VERCEL_ENV));
const fallbackBaseURL = isStrictProductionEnvironment ? undefined : "http://localhost:3000";
const fallbackSecret = isStrictProductionEnvironment ? undefined : devSecret;
const configuredTrustedOrigins = process.env.N3_AUTH_TRUSTED_ORIGINS
  ?.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const localTrustedOrigins = isStrictProductionEnvironment
  ? []
  : ["http://localhost:3000", "http://localhost:3003", "https://*.trycloudflare.com"];

export const auth = betterAuth({
  appName: "N3",
  baseURL: process.env.BETTER_AUTH_URL || fallbackBaseURL,
  basePath: "/api/auth",
  secret: process.env.BETTER_AUTH_SECRET || fallbackSecret,
  trustedOrigins: configuredTrustedOrigins ?? localTrustedOrigins,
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
