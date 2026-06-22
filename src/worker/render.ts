import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import {
  renderMedia,
  renderStill,
  selectComposition,
  type ChromeMode,
} from "@remotion/renderer";
import type { ReelProps } from "../shared/types.js";

type Browser = { executable: string | null; mode: ChromeMode };

/**
 * Find a cached `chrome-headless-shell` (Playwright/Puppeteer drop one in).
 * A headless shell is what Remotion uses by default and — crucially — is NOT
 * the user's everyday Chrome, so launching it never hands off to an already
 * running instance (which caused "got no response" on localhost:3000).
 */
function findHeadlessShell(): string | null {
  const roots = [
    path.join(os.homedir(), "Library/Caches/ms-playwright"), // macOS Playwright
    path.join(os.homedir(), ".cache/ms-playwright"), // Linux Playwright
    path.join(os.homedir(), ".cache/puppeteer"), // Puppeteer
  ];
  for (const root of roots) {
    let versions: string[];
    try {
      versions = fs.readdirSync(root).sort().reverse();
    } catch {
      continue;
    }
    for (const v of versions) {
      let platDirs: string[];
      try {
        platDirs = fs.readdirSync(path.join(root, v));
      } catch {
        continue;
      }
      for (const plat of platDirs) {
        const bin = path.join(root, v, plat, "chrome-headless-shell");
        if (fs.existsSync(bin)) return bin;
      }
    }
  }
  return null;
}

/**
 * Resolve a browser already on the machine so Remotion never downloads one
 * (that download fails behind TLS-intercepting proxies). Env var wins;
 * otherwise prefer a headless shell. null => let Remotion manage its own.
 */
function resolveBrowser(): Browser {
  const env = process.env.REMOTION_BROWSER_EXECUTABLE;
  if (env) {
    return { executable: env, mode: /headless/i.test(env) ? "headless-shell" : "chrome-for-testing" };
  }
  const shell = findHeadlessShell();
  if (shell) return { executable: shell, mode: "headless-shell" };
  for (const c of ["/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    if (fs.existsSync(c)) return { executable: c, mode: "chrome-for-testing" };
  }
  return { executable: null, mode: "headless-shell" };
}

let cachedServeUrl: string | null = null;

async function getServeUrl(): Promise<string> {
  if (cachedServeUrl) return cachedServeUrl;
  cachedServeUrl = await bundle({
    entryPoint: path.resolve("remotion/src/index.ts"),
    // webpackOverride: (c) => c, // add loaders here if needed
  });
  return cachedServeUrl;
}

export interface RenderResult {
  videoPath: string;
  thumbPath: string;
  durationSec: number;
}

/**
 * Local render via @remotion/renderer. For scale, swap to renderMediaOnLambda
 * (RENDER_ENGINE=lambda) — same inputProps, autoscaling, chunked + parallel.
 */
export async function renderReel(
  props: ReelProps,
  outVideo: string,
  outThumb: string,
  onProgress: (pct: number) => void
): Promise<RenderResult> {
  const serveUrl = await getServeUrl();

  const { executable: browserExecutable, mode: chromeMode } = resolveBrowser();
  console.log(`render browser: ${browserExecutable ?? "(Remotion-managed)"} [${chromeMode}]`);

  const composition = await selectComposition({
    serveUrl,
    id: "Reel",
    inputProps: props,
    browserExecutable,
    chromeMode,
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outVideo,
    inputProps: props,
    crf: 23,
    browserExecutable,
    chromeMode,
    onProgress: ({ progress }) => onProgress(Math.round(progress * 100)),
  });

  // Thumbnail from ~1s in.
  await renderStill({
    composition,
    serveUrl,
    output: outThumb,
    inputProps: props,
    frame: Math.round(props.fps * 1),
    browserExecutable,
    chromeMode,
  });

  return {
    videoPath: outVideo,
    thumbPath: outThumb,
    durationSec: composition.durationInFrames / composition.fps,
  };
}
