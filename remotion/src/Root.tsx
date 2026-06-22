import { Composition } from "remotion";
import { Reel } from "./Reel";
import { reelSchema, defaultReelProps, calcDurationInFrames } from "./schema";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Reel"
      component={Reel}
      durationInFrames={calcDurationInFrames(defaultReelProps)}
      fps={defaultReelProps.fps}
      width={1080}
      height={1920}
      schema={reelSchema}
      defaultProps={defaultReelProps}
      // duration depends on props, so recompute when props change in Studio
      calculateMetadata={({ props }) => ({
        durationInFrames: calcDurationInFrames(props),
        fps: props.fps,
      })}
    />
  );
};
