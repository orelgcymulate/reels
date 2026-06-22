import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Overlay } from "../../src/shared/types";

export const TextOverlay: React.FC<{
  overlay: Overlay;
  fontFamily: string;
  accent: string;
}> = ({ overlay, fontFamily, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 25 });
  const y = interpolate(enter, [0, 1], [40, 0]);
  const opacity = enter;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 220,
      }}
    >
      {/* subtle gradient scrim for legibility */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 45%)",
        }}
      />
      <div
        style={{
          transform: `translateY(${y}px)`,
          opacity,
          textAlign: "center",
          fontFamily,
          color: accent,
          textShadow: "0 2px 12px rgba(0,0,0,0.5)",
          padding: "0 60px",
        }}
      >
        {overlay.names && (
          <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: 1 }}>
            {overlay.names}
          </div>
        )}
        {overlay.date && (
          <div style={{ fontSize: 34, marginTop: 12, letterSpacing: 6 }}>
            {overlay.date}
          </div>
        )}
        {overlay.caption && (
          <div style={{ fontSize: 30, marginTop: 18, fontStyle: "italic" }}>
            {overlay.caption}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
