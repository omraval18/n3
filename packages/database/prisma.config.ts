import { config as loadDotenv } from "dotenv";
import { resolve } from "node:path";
import { defineConfig, env } from "prisma/config";

loadDotenv({
  path: resolve(import.meta.dirname, "../../.env")
});

export default defineConfig({
  schema: "./prisma/schema.prisma",
  migrations: {
    path: "./prisma/migrations"
  },
  datasource: {
    url: env("POSTGRES_URL")
  }
});
