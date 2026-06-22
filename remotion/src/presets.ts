import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import type { TransitionPresentation } from "@remotion/transitions";
import type { Style } from "../../src/shared/types";

export interface StylePreset {
  fontFamily: string;
  accent: string;
  // returns the transition to use between clip i and i+1
  transition: (i: number) => TransitionPresentation<Record<string, unknown>>;
}

export const PRESETS: Record<Style, StylePreset> = {
  romantic: {
    fontFamily: "Georgia, 'Times New Roman', serif",
    accent: "#f5e6d3",
    transition: () => fade(),
  },
  upbeat: {
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    accent: "#ffffff",
    transition: (i) => (i % 2 ? slide({ direction: "from-left" }) : wipe()),
  },
  classic: {
    fontFamily: "'Didot', Georgia, serif",
    accent: "#ffffff",
    transition: () => fade(),
  },
};
