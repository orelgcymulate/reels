import express from "express";
import cors from "cors";
import { nanoid } from "nanoid";
import { z } from "zod";
import { StyleSchema, OverlaySchema } from "../shared/types.js";
import type { Reel } from "../shared/types.js";
import { store } from "./store.js";
import {
  createUploadTargets,
  writeObject,
  publicUrl,
  ROOT,
} from "./storage.js";
import { enqueueRender } from "./queue.js";

const app = express();
app.use(cors());
app.use(express.json());
// raw body for the local upload sink
app.use("/_upload", express.raw({ type: "*/*", limit: "25mb" }));

const PHOTO_COUNT = 10;

const CreateReelBody = z.object({
  title: z.string().optional(),
  style: StyleSchema.default("romantic"),
  overlay: OverlaySchema.optional(),
  music: z.object({ trackId: z.string().optional() }).optional(),
});

// POST /reels — create draft + presigned upload targets
app.post("/reels", async (req, res) => {
  const body = CreateReelBody.parse(req.body);
  const id = nanoid();
  const assetIds = Array.from({ length: PHOTO_COUNT }, () => nanoid());
  const uploads = await createUploadTargets(id, assetIds);

  const now = new Date().toISOString();
  const reel: Reel = {
    id,
    userId: "demo-user",
    title: body.title,
    style: body.style,
    overlay: body.overlay,
    musicTrackId: body.music?.trackId,
    status: "draft",
    progress: 0,
    assets: uploads.map((u, i) => ({
      id: u.assetId,
      position: i,
      objectKey: u.key,
    })),
    createdAt: now,
    updatedAt: now,
  };
  await store.put(reel);
  res.status(201).json({ reelId: id, uploads });
});

// Local dev upload sink (prod uses presigned S3 PUT instead)
app.put("/_upload/:reelId/:assetId", async (req, res) => {
  const { reelId, assetId } = req.params;
  await writeObject(`uploads/${reelId}/${assetId}`, req.body as Buffer);
  res.status(200).json({ ok: true });
});

// POST /reels/:id/generate — mark uploaded + enqueue render
const GenerateBody = z.object({ order: z.array(z.string()).optional() });
app.post("/reels/:id/generate", async (req, res) => {
  const reel = await store.get(req.params.id);
  if (!reel) return res.status(404).json({ error: "not_found" });
  const { order } = GenerateBody.parse(req.body ?? {});

  await store.update(reel.id, { status: "queued", progress: 0, error: undefined });
  const jobId = await enqueueRender({ reelId: reel.id, order });
  res.status(202).json({ jobId, status: "queued" });
});

// GET /reels/:id — current state (client polls this)
app.get("/reels/:id", async (req, res) => {
  const reel = await store.get(req.params.id);
  if (!reel) return res.status(404).json({ error: "not_found" });
  res.json({
    reelId: reel.id,
    status: reel.status,
    progress: reel.progress,
    durationSec: reel.durationSec,
    videoUrl: reel.videoKey ? publicUrl(reel.videoKey) : undefined,
    thumbnailUrl: reel.thumbnailKey ? publicUrl(reel.thumbnailKey) : undefined,
    error: reel.error,
  });
});

// Serve rendered output + thumbnails in local mode (prod serves from S3/CDN)
app.use("/files", express.static(ROOT));

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`API on http://localhost:${port}`));
