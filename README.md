# reel-mvp

Turn 10 event photos into a cinematic 9:16 MP4 reel. Runnable scaffold:
**Remotion composition + Express API + BullMQ worker** (smart-crop → motion plan
→ render). Runs locally with no cloud account; clear swap points for S3,
Postgres, and Remotion Lambda.

## Architecture

```
React app (web/)  — select 10 → setup → progress → player
   │  POST /reels → presigned uploads → PUT bytes → POST /generate → GET /reels/:id (poll)
   ▼
Express API  ──enqueue──▶  Redis (BullMQ)  ──▶  Worker
   │                                              │ analyze (smartcrop) → plan → render (Remotion)
   ▼                                              ▼
Redis store (reel state)                    data/output/<id>/reel.mp4
```

| Concern        | MVP (this repo)            | Production swap                         |
|----------------|----------------------------|-----------------------------------------|
| Object storage | local disk (`data/`)        | S3 presigned PUT (`src/api/storage.ts`) |
| Reel state     | SQLite (`src/api/db.ts`)    | Postgres (same store API)               |
| Job queue      | Redis + BullMQ              | same (or SQS)                           |
| Render         | `@remotion/renderer` local  | `@remotion/lambda` (`render.ts`)        |
| Crop           | smartcrop-sharp             | + face detection                        |

> State lives in SQLite (`data/reel.db`); Redis is used **only** for the
> BullMQ job queue.

## Prereqs

- Node 18+, `ffmpeg` on PATH (Remotion needs it), and a Redis instance:
  `docker run -p 6379:6379 redis` (or `brew services start redis`).

## Run

```bash
cp .env.example .env
npm install --legacy-peer-deps   # sharp prebuilt needs legacy peer resolution
npm run studio      # (optional) live-preview the composition in Remotion Studio
npm run api         # terminal 1 — API on :4000
npm run worker      # terminal 2 — render worker

# Web app (terminal 3):
cd web && npm install && npm run dev   # http://localhost:5173

# …or skip the UI and run the full flow from the CLI:
./scripts/demo.sh /path/to/10-images
```

Output lands in `data/output/<reelId>/reel.mp4` and is served at
`http://localhost:4000/files/output/<reelId>/reel.mp4` (what the player loads).

## Key files

- `web/src/App.tsx` — frontend flow: select 10 → reorder → style/text → progress → player
- `web/src/api.ts` — typed API client
- `remotion/src/Reel.tsx` — composition: Ken Burns + transitions + overlay + audio
- `remotion/src/KenBurns.tsx` — focal-box-driven zoom/pan
- `remotion/src/presets.ts` — romantic / upbeat / classic style bundles
- `src/shared/plan.ts` — duration math + rule-based motion assignment
- `src/worker/analyze.ts` — smart 9:16 crop (+ EXIF orient)
- `src/worker/render.ts` — Remotion render (local; Lambda swap noted)
- `src/api/server.ts` — API contracts from the spec

## Notes / next steps

- **Parallax** is faked-ready but not wired: duplicate the image as a blurred
  background layer panning opposite the foreground (see spec). True depth-based
  parallax (depth-anything/MiDaS) is v2.
- **Auto-order** (vision-LLM narrative ordering) is a flagged optional pass;
  the worker currently honors upload order or an explicit `order[]`.
- Add face detection in `analyze.ts` to guarantee no cropped heads.
