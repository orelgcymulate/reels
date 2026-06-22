import sharp from "sharp";
import smartcrop from "smartcrop-sharp";
import type { CropBox } from "../shared/types.js";

// Target 9:16 aspect for the crop suggestion.
const TARGET_W = 1080;
const TARGET_H = 1920;

export interface Analysis {
  width: number;
  height: number;
  crop: CropBox; // normalized 0..1 focal region
}

/**
 * Smart 9:16 crop. smartcrop-sharp uses edge/saliency/skin heuristics to find
 * the most important region. For production, expand this box to include all
 * detected faces (face-api / a hosted face API) before normalizing.
 */
export async function analyzeImage(filePath: string): Promise<Analysis> {
  // EXIF auto-orient first so we never crop a sideways image.
  const oriented = await sharp(filePath).rotate().toBuffer();
  const meta = await sharp(oriented).metadata();
  const width = meta.width ?? TARGET_W;
  const height = meta.height ?? TARGET_H;

  const result = await smartcrop.crop(oriented, {
    width: TARGET_W,
    height: TARGET_H,
    minScale: 1,
  });
  const c = result.topCrop;

  return {
    width,
    height,
    crop: {
      x: clamp01(c.x / width),
      y: clamp01(c.y / height),
      w: clamp01(c.width / width),
      h: clamp01(c.height / height),
    },
  };
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}
