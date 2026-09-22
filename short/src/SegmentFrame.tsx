import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";

export const SCREEN_TOP = 360;
export const SCREEN_HEIGHT = 608;

export const SegmentFrame: React.FC<{
  mode: "face" | "screen";
  children: React.ReactNode;
}> = ({ mode, children }) => {
  const frame = useCurrentFrame();

  const scale = interpolate(frame, [0, 9], [1.06, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  if (mode === "face") {
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <div style={{ width: "100%", height: "100%", scale: String(scale) }}>
          {children}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: SCREEN_TOP,
          left: 0,
          width: 1080,
          height: SCREEN_HEIGHT,
          borderRadius: 28,
          overflow: "hidden",
          boxShadow: "0 30px 90px rgba(0,0,0,0.55)",
          scale: String(scale),
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
