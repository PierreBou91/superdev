import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Storage abstraction written against the S3 PutObject/GetObject contract but
 * backed by the local filesystem (a Docker volume in production). Swapping in
 * MinIO/S3 later means replacing this module only — callers and the DB schema
 * are unchanged.
 */
export interface Storage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

const root = path.resolve(process.env.UPLOADS_DIR ?? "./uploads");

function resolveKey(key: string): string {
  // Prevent path traversal: the resolved path must stay under root.
  const full = path.resolve(root, key);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return full;
}

const localStorage: Storage = {
  async put(key, data) {
    const full = resolveKey(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  },
  async get(key) {
    return fs.readFile(resolveKey(key));
  },
  async delete(key) {
    await fs.rm(resolveKey(key), { force: true });
  },
};

export const storage: Storage = localStorage;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
]);
