import { Queue, type ConnectionOptions } from "bullmq";
import type { RenderJobData } from "../shared/types.js";

export const REEL_QUEUE = "reel-render";

// Plain options so BullMQ builds its own (bundled) ioredis client — avoids
// version clashes from passing in a separately-installed instance.
const url = new URL(process.env.REDIS_URL ?? "redis://127.0.0.1:6379");
export const connection: ConnectionOptions = {
  host: url.hostname,
  port: Number(url.port || 6379),
  maxRetriesPerRequest: null,
};

export const reelQueue = new Queue<RenderJobData, unknown, string>(REEL_QUEUE, {
  connection,
});

export async function enqueueRender(data: RenderJobData): Promise<string> {
  const job = await reelQueue.add("render", data, {
    attempts: 2,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 200,
    // idempotency: one active job per reel
    jobId: `reel-${data.reelId}`,
  });
  return job.id!;
}
