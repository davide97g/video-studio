import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const HookTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scale = spring({ frame, fps, config: { damping: 12, stiffness: 200 } });

  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div
        style={{
          position: "absolute",
          top: 170,
          textAlign: "center",
          scale: String(scale),
          rotate: "-2deg",
        }}
      >
        <div
          style={{
            fontSize: 88,
            fontWeight: 900,
            color: "white",
            lineHeight: 1.1,
            textShadow:
              "0 0 24px rgba(0,0,0,0.9), 4px 4px 0 #000, -4px 4px 0 #000, 4px -4px 0 #000, -4px -4px 0 #000",
          }}
        >
          🚨 OPUS 5<br />È USCITO?!
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ProphetBadge: React.FC = () => {
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: 1560, textAlign: "center" }}>
        <div
          style={{
            fontSize: 74,
            fontWeight: 900,
            color: "#FFD84D",
            letterSpacing: 4,
            textShadow:
              "0 0 20px rgba(0,0,0,0.9), 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000",
          }}
        >
          VERO PROFETA
        </div>
        <div
          style={{
            marginTop: 10,
            fontSize: 42,
            fontWeight: 700,
            color: "white",
            textShadow: "0 0 14px rgba(0,0,0,0.9), 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000",
          }}
        >
          2 giorni prima del rilascio ufficiale
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const PlotTwist: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scale = spring({ frame, fps, config: { damping: 10, stiffness: 260 } });
  const opacity = interpolate(frame, [fps * 1.4, fps * 1.8], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.4, 0, 1, 1),
  });

  return (
    <AbsoluteFill style={{ alignItems: "center", opacity }}>
      <div
        style={{
          position: "absolute",
          top: 190,
          padding: "24px 56px",
          borderRadius: 26,
          backgroundColor: "#FF3B30",
          rotate: "-4deg",
          scale: String(scale),
          fontSize: 84,
          fontWeight: 900,
          color: "white",
          boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
        }}
      >
        PLOT TWIST 🤯
      </div>
    </AbsoluteFill>
  );
};
