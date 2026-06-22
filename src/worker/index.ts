import fs from "node:fs/promises";
import path from "node:path";
import { Worker } from "bullmq";
import { REEL_QUEUE, connection } from "../api/queue.js";
import { store } from "../api/store.js";
import { localPath, publicUrl, outputKey, ROOT } from "../api/storage.js";
import { assignMotion, computeTiming } from "../shared/plan.js";
import { analyzeImage } from "./analyze.js";
import { renderReel } from "./render.js";
import type { Photo, ReelProps, RenderJobData } from "../shared/types.js";

const worker = new Worker<RenderJobData, unknown, string>(
  REEL_QUEUE,
  async (job) => {
    const { reelId, order } = job.data;
    const reel = await store.get(reelId);
    if (!reel) throw new Error(`reel ${reelId} not found`);

    // ---- ANALYZE ----
    await store.update(reelId, { status: "analyzing", progress: 5 });
    const ordered = order
      ? [...reel.assets].sort(
          (a, b) => order.indexOf(a.id) - order.indexOf(b.id)
        )
      : [...reel.assets].sort((a, b) => a.position - b.position);

    const timing = computeTiming(ordered.length);
    const photos: Photo[] = [];
    for (let i = 0; i < ordered.length; i++) {
      const asset = ordered[i];
      const file = localPath(asset.objectKey);
      const { crop } = await analyzeImage(file);
      const motion = assignMotion(crop, i);
      photos.push({ src: publicUrl(asset.objectKey), crop, motion });
      await store.update(reelId, {
        progress: 5 + Math.round((i / ordered.length) * 15),
      });
    }

    // ---- PLAN ----
    const musicKey = reel.musicKey; // optional uploaded track
    const props: ReelProps = {
      photos: photos as ReelProps["photos"],
      style: reel.style,
      overlay: reel.overlay,
      audioSrc: musicKey ? publicUrl(musicKey) : undefined,
      fps: timing.fps,
      perPhotoSec: timing.perPhotoSec,
      transitionSec: timing.transitionSec,
    };

    // ---- RENDER ----
    await store.update(reelId, { status: "rendering", progress: 20 });
    const videoKey = outputKey(reelId, "mp4");
    const thumbKey = outputKey(reelId, "thumb");
    const outVideo = path.join(ROOT, videoKey);
    const outThumb = path.join(ROOT, thumbKey);
    await fs.mkdir(path.dirname(outVideo), { recursive: true });

    const result = await renderReel(props, outVideo, outThumb, (pct) => {
      // map render 0..100 -> overall 20..98 (best-effort progress)
      void store.update(reelId, { progress: 20 + Math.round(pct * 0.78) });
    });

    // ---- PUBLISH ----
    await store.update(reelId, {
      status: "completed",
      progress: 100,
      videoKey,
      thumbnailKey: thumbKey,
      durationSec: result.durationSec,
    });
    return { videoKey, durationSec: result.durationSec };
  },
  { connection, concurrency: 2 }
);

worker.on("failed", (job, err) => {
  if (job) {
    void store.update(job.data.reelId, { status: "failed", error: err.message });
  }
  console.error(`render failed for ${job?.data.reelId}:`, err.message);
});

worker.on("completed", (job) =>
  console.log(`render completed for ${job.data.reelId}`)
);

console.log("Worker listening on queue:", REEL_QUEUE);
