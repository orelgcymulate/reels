import type { CropBox, Motion } from "./types.js";

/**
 * Rule-based motion assignment — no ML.
 * - Alternate zoomIn / zoomOut so consecutive clips never feel identical.
 * - For a pan, push toward the subject: focal box left-of-center -> panRight.
 * Looks intentional and costs nothing.
 */
export function assignMotion(crop: CropBox, index: number): Motion {
  const focalX = crop.x + crop.w / 2;
  // every 3rd photo gets a pan for variety, the rest alternate zooms
  if (index % 3 === 2) {
    return focalX < 0.5 ? "panRight" : "panLeft";
  }
  return index % 2 === 0 ? "zoomIn" : "zoomOut";
}

export interface Timing {
  fps: number;
  perPhotoSec: number;
  transitionSec: number;
  totalSec: number;
}

/**
 * Pick a per-photo duration that lands the 10-photo reel inside 15–30s.
 * total = n*perPhoto - (n-1)*overlap
 */
export function computeTiming(photoCount = 10): Timing {
  const fps = 30;
  const transitionSec = 0.5;
  const perPhotoSec = 2.6;
  const totalSec = photoCount * perPhotoSec - (photoCount - 1) * transitionSec;
  return { fps, perPhotoSec, transitionSec, totalSec };
}
