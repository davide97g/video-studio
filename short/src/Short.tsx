import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Video } from "@remotion/media";
import { loadFont } from "@remotion/google-fonts/Inter";
import { FPS, SPEECH_MS, TOTAL_MS, segments } from "./edit";
import { Captions } from "./Captions";
import { HookTitle, PlotTwist, ProphetBadge } from "./Overlays";
import { EndCard } from "./EndCard";
import { SegmentFrame } from "./SegmentFrame";

const { fontFamily } = loadFont("normal", { weights: ["700", "800", "900"] });

export const msToFrame = (ms: number) => Math.round((ms / 1000) * FPS);

// horizontal focus (fraction of source width) per face segment
const faceFocusX = (startMs: number) => (startMs === 0 ? 0.5 : 0.65);

const REVEAL_INDEX = segments.findIndex((s) =>
  s.pages.some((p) => p.tokens.some((t) => t.text.startsWith("certo"))),
);

export const Short: React.FC = () => {
  const reveal = segments[REVEAL_INDEX];

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0b0e", fontFamily }}>
      {segments.map((seg) => (
        <Sequence
          key={seg.startMs}
          from={msToFrame(seg.startMs)}
          durationInFrames={
            msToFrame(seg.startMs + seg.durationMs) - msToFrame(seg.startMs)
          }
        >
          <SegmentFrame mode={seg.mode}>
            <Video
              src={staticFile("source.mp4")}
              trimBefore={msToFrame(seg.srcStartMs)}
              trimAfter={msToFrame(seg.srcEndMs)}
              style={
                seg.mode === "face"
                  ? {
                      // manual cover: 1920x1080 source filling 1080x1920,
                      // panned so the speaker stays centered
                      position: "absolute",
                      width: 3414,
                      height: 1920,
                      left: -Math.round(3414 * faceFocusX(seg.startMs) - 540),
                      top: 0,
                    }
                  : { width: 1080, height: 608 }
              }
            />
          </SegmentFrame>
        </Sequence>
      ))}

      <Captions />

      <Sequence durationInFrames={msToFrame(SPEECH_MS)}>
        <ProphetBadge />
      </Sequence>

      <Sequence durationInFrames={msToFrame(segments[0].durationMs)}>
        <HookTitle />
      </Sequence>

      {reveal ? (
        <Sequence from={msToFrame(reveal.startMs)} durationInFrames={msToFrame(1900)}>
          <PlotTwist />
        </Sequence>
      ) : null}

      <Sequence
        from={msToFrame(SPEECH_MS)}
        durationInFrames={msToFrame(TOTAL_MS) - msToFrame(SPEECH_MS)}
      >
        <EndCard />
      </Sequence>
    </AbsoluteFill>
  );
};
