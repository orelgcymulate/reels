const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:4000";

export type Style = "romantic" | "upbeat" | "classic";

export interface Overlay {
  names?: string;
  date?: string;
  caption?: string;
}

export interface UploadTarget {
  assetId: string;
  key: string;
  putUrl: string;
}

export interface CreateReelResponse {
  reelId: string;
  uploads: UploadTarget[];
}

export interface ReelStatus {
  reelId: string;
  status:
    | "draft"
    | "uploaded"
    | "queued"
    | "analyzing"
    | "rendering"
    | "completed"
    | "failed";
  progress: number;
  durationSec?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: string;
}

export async function createReel(input: {
  style: Style;
  overlay?: Overlay;
}): Promise<CreateReelResponse> {
  const res = await fetch(`${BASE}/reels`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`createReel failed: ${res.status}`);
  return res.json();
}

export async function uploadImage(putUrl: string, file: File): Promise<void> {
  const res = await fetch(putUrl, {
    method: "PUT",
    headers: { "content-type": file.type || "image/jpeg" },
    body: file,
  });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`);
}

export async function generate(
  reelId: string,
  order?: string[]
): Promise<{ jobId: string }> {
  const res = await fetch(`${BASE}/reels/${reelId}/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ order }),
  });
  if (!res.ok) throw new Error(`generate failed: ${res.status}`);
  return res.json();
}

export async function getReel(reelId: string): Promise<ReelStatus> {
  const res = await fetch(`${BASE}/reels/${reelId}`);
  if (!res.ok) throw new Error(`getReel failed: ${res.status}`);
  return res.json();
}
