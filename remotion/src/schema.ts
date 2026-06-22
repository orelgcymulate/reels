import { z } from "zod";
import { ReelPropsSchema } from "../../src/shared/types";

// Re-export the shared schema as the Remotion composition schema so Studio
// gets a live-editable props panel and the worker passes the same shape.
export const reelSchema = ReelPropsSchema;
export type ReelSchema = z.infer<typeof reelSchema>;

const placeholder = (n: number) =>
  `https://picsum.photos/seed/reel${n}/1080/1920`;

export const defaultReelProps: ReelSchema = {
  style: "romantic",
  fps: 30,
  perPhotoSec: 2.6,
  transitionSec: 0.5,
  overlay: { names: "Alex & Sam", date: "06 · 22 · 2026" },
  photos: Array.from({ length: 10 }, (_, i) => ({
    src: placeholder(i),
    crop: { x: 0.25, y: 0.2, w: 0.5, h: 0.6 },
    motion: (["zoomIn", "zoomOut", "panLeft", "panRight"] as const)[i % 4],
  })),
};

export function calcDurationInFrames(p: ReelSchema): number {
  const per = Math.round(p.perPhotoSec * p.fps);
  const trans = Math.round(p.transitionSec * p.fps);
  // n sequences minus (n-1) overlapping transitions
  return p.photos.length * per - (p.photos.length - 1) * trans;
}
