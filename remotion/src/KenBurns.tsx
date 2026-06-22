import { AbsoluteFill, Img, interpolate, Easing, useCurrentFrame } from "remotion";
import type { Photo } from "../../src/shared/types";

/**
 * Cinematic Ken Burns motion driven by the focal crop box.
 * Base scale stays > 1 so panning never reveals an empty edge.
 */
export const KenBurns: React.FC<{ photo: Photo; durationInFrames: number }> = ({
  photo,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.ease),
  });

  const scale =
    photo.motion === "zoomIn"
      ? interpolate(p, [0, 1], [1.05, 1.18])
      : photo.motion === "zoomOut"
      ? interpolate(p, [0, 1], [1.18, 1.05])
      : 1.12;

  const tx =
    photo.motion === "panLeft"
      ? interpolate(p, [0, 1], [3, -3])
      : photo.motion === "panRight"
      ? interpolate(p, [0, 1], [-3, 3])
      : 0;

  // Focal point -> object-position keeps the subject framed in 9:16.
  const ox = (photo.crop.x + photo.crop.w / 2) * 100;
  const oy = (photo.crop.y + photo.crop.h / 2) * 100;

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "black" }}>
      <Img
        src={photo.src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: `${ox}% ${oy}%`,
          transform: `scale(${scale}) translateX(${tx}%)`,
          transformOrigin: `${ox}% ${oy}%`,
        }}
      />
    </AbsoluteFill>
  );
};
