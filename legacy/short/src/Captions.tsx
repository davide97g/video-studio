import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FPS, Page, segments } from "./edit";

const HIGHLIGHT = "#FFD84D";

const msToFrame = (ms: number) => Math.round((ms / 1000) * FPS);

const CaptionPage: React.FC<{ page: Page; top: number }> = ({ page, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const absoluteTimeMs = page.startMs + (frame / fps) * 1000;

  const pop = interpolate(frame, [0, 5], [0.9, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div
        style={{
          position: "absolute",
          top,
          maxWidth: 940,
          padding: "26px 46px",
          borderRadius: 30,
          backgroundColor: "rgba(12, 12, 16, 0.85)",
          textAlign: "center",
          scale: String(pop),
        }}
      >
        <span
          style={{
            fontSize: 66,
            fontWeight: 800,
            color: "white",
            lineHeight: 1.25,
            whiteSpace: "pre-wrap",
          }}
        >
          {page.tokens.map((token, i) => {
            const isActive =
              token.fromMs <= absoluteTimeMs && token.toMs > absoluteTimeMs;
            return (
              <span
                key={token.fromMs}
                style={{ color: isActive ? HIGHLIGHT : "white" }}
              >
                {i > 0 ? " " : ""}
                {token.text}
              </span>
            );
          })}
        </span>
      </div>
    </AbsoluteFill>
  );
};

export const Captions: React.FC = () => {
  return (
    <AbsoluteFill>
      {segments.flatMap((seg) =>
        seg.pages.map((page) => {
          const from = msToFrame(page.startMs);
          const duration = msToFrame(page.endMs) - from;
          if (duration <= 0) {
            return null;
          }
          const top = seg.mode === "screen" ? 1120 : 1340;
          return (
            <Sequence key={page.startMs} from={from} durationInFrames={duration}>
              <CaptionPage page={page} top={top} />
            </Sequence>
          );
        }),
      )}
    </AbsoluteFill>
  );
};
