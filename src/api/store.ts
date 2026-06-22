import { db } from "./db.js";
import type { Reel, ReelAsset } from "../shared/types.js";

/**
 * SQLite-backed reel store shared by the API and worker (both open the same
 * db file). Methods stay async so swapping in a networked DB later needs no
 * caller changes; better-sqlite3 itself is synchronous.
 */

interface ReelRow {
  id: string;
  user_id: string;
  title: string | null;
  style: string;
  overlay: string | null;
  music_track_id: string | null;
  music_key: string | null;
  status: string;
  progress: number;
  video_key: string | null;
  thumbnail_key: string | null;
  duration_sec: number | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

interface AssetRow {
  id: string;
  reel_id: string;
  position: number;
  object_key: string;
  width: number | null;
  height: number | null;
  crop: string | null;
  motion: string | null;
}

const upsertReel = db.prepare(`
  INSERT INTO reels (id,user_id,title,style,overlay,music_track_id,music_key,
                     status,progress,video_key,thumbnail_key,duration_sec,error,
                     created_at,updated_at)
  VALUES (@id,@user_id,@title,@style,@overlay,@music_track_id,@music_key,
          @status,@progress,@video_key,@thumbnail_key,@duration_sec,@error,
          @created_at,@updated_at)
  ON CONFLICT(id) DO UPDATE SET
    title=excluded.title, style=excluded.style, overlay=excluded.overlay,
    music_track_id=excluded.music_track_id, music_key=excluded.music_key,
    status=excluded.status, progress=excluded.progress,
    video_key=excluded.video_key, thumbnail_key=excluded.thumbnail_key,
    duration_sec=excluded.duration_sec, error=excluded.error,
    updated_at=excluded.updated_at
`);

const deleteAssets = db.prepare(`DELETE FROM reel_assets WHERE reel_id = ?`);
const insertAsset = db.prepare(`
  INSERT INTO reel_assets (id,reel_id,position,object_key,width,height,crop,motion)
  VALUES (@id,@reel_id,@position,@object_key,@width,@height,@crop,@motion)
`);
const selectReel = db.prepare(`SELECT * FROM reels WHERE id = ?`);
const selectAssets = db.prepare(
  `SELECT * FROM reel_assets WHERE reel_id = ? ORDER BY position`
);

const writeReel = db.transaction((reel: Reel) => {
  upsertReel.run({
    id: reel.id,
    user_id: reel.userId,
    title: reel.title ?? null,
    style: reel.style,
    overlay: reel.overlay ? JSON.stringify(reel.overlay) : null,
    music_track_id: reel.musicTrackId ?? null,
    music_key: reel.musicKey ?? null,
    status: reel.status,
    progress: reel.progress,
    video_key: reel.videoKey ?? null,
    thumbnail_key: reel.thumbnailKey ?? null,
    duration_sec: reel.durationSec ?? null,
    error: reel.error ?? null,
    created_at: reel.createdAt,
    updated_at: reel.updatedAt,
  });
  deleteAssets.run(reel.id);
  for (const a of reel.assets) {
    insertAsset.run({
      id: a.id,
      reel_id: reel.id,
      position: a.position,
      object_key: a.objectKey,
      width: a.width ?? null,
      height: a.height ?? null,
      crop: a.crop ? JSON.stringify(a.crop) : null,
      motion: a.motion ?? null,
    });
  }
});

function rowToReel(row: ReelRow, assets: AssetRow[]): Reel {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title ?? undefined,
    style: row.style as Reel["style"],
    overlay: row.overlay ? JSON.parse(row.overlay) : undefined,
    musicTrackId: row.music_track_id ?? undefined,
    musicKey: row.music_key ?? undefined,
    status: row.status as Reel["status"],
    progress: row.progress,
    videoKey: row.video_key ?? undefined,
    thumbnailKey: row.thumbnail_key ?? undefined,
    durationSec: row.duration_sec ?? undefined,
    error: row.error ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assets: assets.map(
      (a): ReelAsset => ({
        id: a.id,
        position: a.position,
        objectKey: a.object_key,
        width: a.width ?? undefined,
        height: a.height ?? undefined,
        crop: a.crop ? JSON.parse(a.crop) : undefined,
        motion: (a.motion as ReelAsset["motion"]) ?? undefined,
      })
    ),
  };
}

export const store = {
  async put(reel: Reel): Promise<void> {
    writeReel(reel);
  },
  async get(id: string): Promise<Reel | undefined> {
    const row = selectReel.get(id) as ReelRow | undefined;
    if (!row) return undefined;
    const assets = selectAssets.all(id) as AssetRow[];
    return rowToReel(row, assets);
  },
  async update(id: string, patch: Partial<Reel>): Promise<Reel | undefined> {
    const cur = await this.get(id);
    if (!cur) return undefined;
    const next: Reel = { ...cur, ...patch, updatedAt: new Date().toISOString() };
    writeReel(next);
    return next;
  },
};
