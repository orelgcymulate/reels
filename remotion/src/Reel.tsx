import { AbsoluteFill, Audio } from "remotion";
import {
  TransitionSeries,
  linearTiming,
} from "@remotion/transitions";
import { KenBurns } from "./KenBurns";
import { TextOverlay } from "./TextOverlay";
import { PRESETS } from "./presets";
import type { ReelSchema } from "./schema";

export const Reel: React.FC<ReelSchema> = ({
  photos,
  style,
  overlay,
  audioSrc,
  fps,
  perPhotoSec,
  transitionSec,
}) => {
  const preset = PRESETS[style];
  const durF = Math.round(perPhotoSec * fps);
  const transF = Math.round(transitionSec * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <TransitionSeries>
        {photos.flatMap((photo, i) => {
          const seq = (
            <TransitionSeries.Sequence key={`s-${i}`} durationInFrames={durF}>
              <KenBurns photo={photo} durationInFrames={durF} />
            </TransitionSeries.Sequence>
          );
          if (i === photos.length - 1) return [seq];
          const trans = (
            <TransitionSeries.Transition
              key={`t-${i}`}
              presentation={preset.transition(i)}
              timing={linearTiming({ durationInFrames: transF })}
            />
          );
          return [seq, trans];
        })}
      </TransitionSeries>

      {overlay && (overlay.names || overlay.date || overlay.caption) && (
        <TextOverlay
          overlay={overlay}
          fontFamily={preset.fontFamily}
          accent={preset.accent}
        />
      )}

      {audioSrc && <Audio src={audioSrc} volume={0.85} />}
    </AbsoluteFill>
  );
};
