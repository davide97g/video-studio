import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";

export const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const like = spring({ frame, fps, config: { damping: 12, stiffness: 190 } });
  const sub = spring({
    frame: frame - Math.round(fps * 0.35),
    fps,
    config: { damping: 12, stiffness: 190 },
  });
  const tail = spring({
    frame: frame - Math.round(fps * 0.7),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0b0b0e",
        alignItems: "center",
        justifyContent: "center",
        gap: 46,
      }}
    >
      <div
        style={{
          fontSize: 108,
          fontWeight: 900,
          color: "white",
          scale: String(like),
        }}
      >
        👍 LIKE
      </div>
      <div
        style={{
          fontSize: 108,
          fontWeight: 900,
          color: "#FFD84D",
          scale: String(sub),
        }}
      >
        🔔 SUBSCRIBE
      </div>
      <div
        style={{
          fontSize: 46,
          fontWeight: 700,
          color: "rgba(255,255,255,0.7)",
          scale: String(tail),
        }}
      >
        per altri scherzi così 😈
      </div>
    </AbsoluteFill>
  );
};
