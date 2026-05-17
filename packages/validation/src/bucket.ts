import { z } from "zod";

export const bucketNameSchema = z
  .string()
  .trim()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/, {
    message: "Bucket names must be lowercase and DNS-safe."
  })
  .refine((value) => !value.includes(".."), {
    message: "Bucket names cannot contain consecutive dots."
  });

export const createBucketSchema = z.object({
  name: bucketNameSchema
});
