import { z } from "zod";

export const objectKeySchema = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !value.startsWith("/"), {
    message: "Object keys cannot start with a slash."
  })
  .refine((value) => !value.split("/").some((segment) => segment === ".."), {
    message: "Object keys cannot contain traversal segments."
  });

export const objectMetadataSchema = z
  .record(z.string().min(1).max(64).regex(/^[a-z0-9-]+$/), z.string().max(256))
  .refine((value) => Object.keys(value).length <= 32, {
    message: "Metadata can have at most 32 keys."
  });

export const listObjectsQuerySchema = z.object({
  prefix: z.string().max(1024).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100)
});

export const updateObjectMetadataSchema = z.object({
  metadata: objectMetadataSchema
});
