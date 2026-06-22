import fs from "node:fs/promises";
import path from "node:path";

/**
 * Minimal storage abstraction. Default = local disk so the MVP runs with no
 * cloud account. Swap STORAGE_DRIVER=s3 and implement the S3 branch with
 * @aws-sdk/s3-request-presigner for production.
 */
const DRIVER = process.env.STORAGE_DRIVER ?? "local";
const ROOT = path.resolve(process.env.LOCAL_STORAGE_DIR ?? "./data");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const OUTPUT_DIR = path.join(ROOT, "output");
const PORT = process.env.API_PORT ?? "4000";

export interface UploadTarget {
  assetId: string;
  key: string;
  putUrl: string; // where the client PUTs the bytes
}

/** Create N presigned upload targets. */
export async function createUploadTargets(
  reelId: string,
  ids: string[]
): Promise<UploadTarget[]> {
  if (DRIVER === "s3") {
    // TODO(prod): return real presigned PUT urls.
    throw new Error("S3 driver not implemented in MVP scaffold");
  }
  await fs.mkdir(path.join(UPLOAD_DIR, reelId), { recursive: true });
  return ids.map((assetId) => {
    const key = `uploads/${reelId}/${assetId}`;
    return {
      assetId,
      key,
      // Local dev: client PUTs to the API's own upload sink (see routes).
      putUrl: `http://localhost:${PORT}/_upload/${reelId}/${assetId}`,
    };
  });
}

export async function writeObject(key: string, data: Buffer): Promise<void> {
  const full = path.join(ROOT, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
}

/** Absolute filesystem path for a key (worker reads originals from here). */
export function localPath(key: string): string {
  return path.join(ROOT, key);
}

/**
 * An HTTP URL the browser AND the Remotion renderer can load over the network.
 * Local mode serves objects from the API's /files mount; prod returns the
 * S3/CDN URL.
 */
export function publicUrl(key: string): string {
  if (DRIVER === "s3") return `https://example-bucket.s3.amazonaws.com/${key}`;
  return `http://localhost:${PORT}/files/${key}`;
}

export function outputKey(reelId: string, kind: "mp4" | "thumb"): string {
  return kind === "mp4"
    ? `output/${reelId}/reel.mp4`
    : `output/${reelId}/thumb.jpg`;
}

export { UPLOAD_DIR, OUTPUT_DIR, ROOT };
