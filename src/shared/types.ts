import { z } from "zod";

export const StyleSchema = z.enum(["romantic", "upbeat", "classic"]);
export type Style = z.infer<typeof StyleSchema>;

export const MotionSchema = z.enum(["zoomIn", "zoomOut", "panLeft", "panRight"]);
export type Motion = z.infer<typeof MotionSchema>;

/** Normalized focal region (0..1) the renderer keeps in frame. */
export const CropBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0).max(1),
  h: z.number().min(0).max(1),
});
export type CropBox = z.infer<typeof CropBoxSchema>;

/** A fully-resolved photo ready for the Remotion composition. */
export const PhotoSchema = z.object({
  src: z.string(), // public/serveable URL or file:// path at render time
  crop: CropBoxSchema,
  motion: MotionSchema,
});
export type Photo = z.infer<typeof PhotoSchema>;

export const OverlaySchema = z.object({
  names: z.string().optional(),
  date: z.string().optional(),
  caption: z.string().optional(),
});
export type Overlay = z.infer<typeof OverlaySchema>;

/** The exact props the Remotion <Reel/> composition consumes. */
export const ReelPropsSchema = z.object({
  photos: z.array(PhotoSchema).length(10),
  style: StyleSchema,
  overlay: OverlaySchema.optional(),
  audioSrc: z.string().optional(),
  fps: z.number().default(30),
  perPhotoSec: z.number().default(2.6),
  transitionSec: z.number().default(0.5),
});
export type ReelProps = z.infer<typeof ReelPropsSchema>;

export type ReelStatus =
  | "draft"
  | "uploaded"
  | "queued"
  | "analyzing"
  | "rendering"
  | "completed"
  | "failed";

export interface ReelAsset {
  id: string;
  position: number;
  objectKey: string; // key in storage
  width?: number;
  height?: number;
  crop?: CropBox;
  motion?: Motion;
}

export interface Reel {
  id: string;
  userId: string;
  title?: string;
  style: Style;
  overlay?: Overlay;
  musicTrackId?: string;
  musicKey?: string;
  status: ReelStatus;
  progress: number; // 0..100
  assets: ReelAsset[];
  videoKey?: string;
  thumbnailKey?: string;
  durationSec?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/** Job payload placed on the queue. */
export interface RenderJobData {
  reelId: string;
  order?: string[]; // optional asset id ordering
}
