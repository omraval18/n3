import { FileSystemStorageAdapter } from "@repo/storage-fs";
import { resolve } from "node:path";

const dataRoot =
  process.env.N3_STORAGE_ROOT ??
  resolve(process.cwd(), "../../.n3-storage");

export const storageAdapter = new FileSystemStorageAdapter({
  dataRoot
});
