import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// H.264 / yuv420p is the safe default for Instagram, TikTok, Shorts.
Config.setCodec("h264");
