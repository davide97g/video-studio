import { loadFont } from "@remotion/google-fonts/ShadowsIntoLight";
import { Audio, Video } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  random,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";

// One generic handwriting face for titles and notes alike.
const { fontFamily: handFont } = loadFont("normal", {
  weights: ["400"],
  subsets: ["latin"],
});

export const chapterCardSchema = z.object({
  variant: z.enum(["paper", "dark"]),
  chapter: z.string(),
  title: z.string(),
  subtitle: z.string(),
  // Mood wash that floods the frame before the cut out ("none" to skip).
  wash: z.enum(["none", "red", "blue"]),
  // Optional file in public/ shown behind the dark variant (darkened).
  footage: z.string(),
  seed: z.number(),
  // Pen-on-paper scratch synced to the writing.
  sound: z.boolean(),
  // Dark only: where the words sit and how big they are.
  layout: z.enum(["left", "bottom", "right", "center"]),
  size: z.number(),
  // Dark only: title word index that gets a hand-drawn underline (-1 for none).
  mark: z.number(),
  // Dark only: the one extra color, used by the underline.
  accent: z.string(),
});

export type ChapterCardProps = z.infer<typeof chapterCardSchema>;

// Marker colors pulled from the hand-drawn title in the reference.
const MARKERS = ["#d8452f", "#e8892c", "#3f9b52", "#2f6fc4", "#8a4fb8", "#c9a321", "#1f8f8a"];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

// Shared timing so the sound cues land on the same frames as the visuals.
const PAPER_TITLE_START = 14;
// One real marker stroke is ~0.3s, so a letter gets 4 frames to write on.
const PER_LETTER = 4;
const DARK_WORD_START = 12;
const DARK_WORD_GAP = 9;

const paperTitleEnd = (title: string) => PAPER_TITLE_START + [...title].length * PER_LETTER;
const darkWordCount = (title: string) => title.split(/\s+/).filter(Boolean).length;
// The underline goes in once the last word has landed.
const DARK_MARK_FRAMES = 14;
const darkMarkStart = (title: string) => DARK_WORD_START + (darkWordCount(title) - 1) * DARK_WORD_GAP + 8;
const darkSubStart = (title: string, mark: number) =>
  mark >= 0
    ? darkMarkStart(title) + DARK_MARK_FRAMES + 4
    : DARK_WORD_START + darkWordCount(title) * DARK_WORD_GAP + 6;

// Title length drives the card length; short titles keep the default hold.
export const chapterDuration = ({ variant, title, mark }: ChapterCardProps) =>
  variant === "paper"
    ? Math.max(120, paperTitleEnd(title) + 30 + 45)
    : Math.max(105, darkSubStart(title, mark) + 55);

// Real CC0 marker recordings, cut by scripts/cut-real-sfx.py.
const STROKES = Array.from({ length: 11 }, (_, i) => `sfx/stroke-${i + 1}.wav`);
const DABS = Array.from({ length: 8 }, (_, i) => `sfx/dab-${i + 1}.wav`);

// frames = how long the clip may ring before it's faded out, so strokes never pile up.
type Cue = { from: number; src: string; volume: number; rate: number; frames: number };

// Walk the pool with a random stride so the same take never plays twice in a row.
const pick = (pool: string[], key: string, i: number) =>
  pool[(i * 3 + Math.floor(random(`p${key}`) * pool.length)) % pool.length];

const series = (
  pool: string[],
  from: number,
  count: number,
  spacing: number,
  frames: number,
  key: string,
  volume: number,
): Cue[] =>
  Array.from({ length: count }, (_, i) => ({
    from: from + i * spacing,
    src: pick(pool, key, i),
    volume: volume * (0.75 + random(`sa${key}-${i}`) * 0.25),
    rate: 0.95 + random(`sr${key}-${i}`) * 0.1,
    frames,
  }));

const penCues = ({ variant, chapter, title, subtitle, seed, mark }: ChapterCardProps): Cue[] => {
  if (variant === "paper") {
    const titleEnd = paperTitleEnd(title);
    // One stroke per letter, silent on spaces like a pen lift.
    const letters = [...title].flatMap((ch, i) =>
      ch === " "
        ? []
        : [
            {
              from: PAPER_TITLE_START + i * PER_LETTER,
              src: pick(STROKES, `t${seed}`, i),
              volume: 0.8 + random(`ta${seed}-${i}`) * 0.2,
              rate: 0.95 + random(`tr${seed}-${i}`) * 0.1,
              frames: PER_LETTER + 3,
            },
          ],
    );
    return [
      ...series(DABS, 4, Math.min(Math.ceil(chapter.length / 3), 4), 2, 5, `c${seed}`, 0.45),
      ...letters,
      { from: titleEnd, src: "sfx/line.wav", volume: 0.85, rate: 1, frames: 18 },
      ...series(DABS, titleEnd + 8, Math.min(Math.ceil(subtitle.length / 4), 5), 2, 5, `s${seed}`, 0.4),
    ];
  }
  const words = title.split(/\s+/).filter(Boolean);
  return [
    ...series(DABS, 2, chapter ? 3 : 0, 2, 5, `c${seed}`, 0.4),
    ...series(STROKES, DARK_WORD_START, words.length, DARK_WORD_GAP, DARK_WORD_GAP + 2, `w${seed}`, 0.95),
    ...(mark >= 0 ? [{ from: darkMarkStart(title), src: "sfx/line.wav", volume: 0.8, rate: 1, frames: 18 }] : []),
    ...series(DABS, darkSubStart(title, mark), subtitle ? 4 : 0, 2, 5, `s${seed}`, 0.4),
  ];
};

const PenSound: React.FC<{ cues: Cue[] }> = ({ cues }) => (
  <>
    {cues.map((c, i) => (
      <Sequence key={i} from={c.from} durationInFrames={c.frames} layout="none">
        <Audio
          src={staticFile(c.src)}
          volume={(f) => c.volume * interpolate(f, [c.frames - 3, c.frames], [1, 0], clamp)}
          playbackRate={c.rate}
        />
      </Sequence>
    ))}
  </>
);

// Film grain: SVG turbulence re-seeded every frame.
const Grain: React.FC<{ opacity: number }> = ({ opacity }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: "overlay", pointerEvents: "none" }}>
      <svg width="100%" height="100%">
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 97} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

// Warm tungsten grade + heavy vignette.
const Grade: React.FC = () => (
  <>
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse at 50% 45%, rgba(255,200,130,0.10), rgba(150,80,20,0.18) 75%)",
        mixBlendMode: "multiply",
      }}
    />
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 75% 70% at 50% 50%, transparent 55%, rgba(10,4,0,0.8) 100%)",
      }}
    />
  </>
);

// Title letters appear one at a time, each its own marker color with a wobble.
const MarkerTitle: React.FC<{ text: string; start: number; seed: number; fontSize: number }> = ({
  text,
  start,
  seed,
  fontSize,
}) => {
  const frame = useCurrentFrame();
  const letters = [...text.toUpperCase()];
  const perLetter = PER_LETTER;

  // Colors advance letter by letter across the whole title.
  let colorIndex = Math.floor(random(`c${seed}`) * MARKERS.length);
  const colors = letters.map((_, i) => {
    colorIndex = (colorIndex + 1 + Math.floor(random(`s${seed}-${i}`) * 2)) % MARKERS.length;
    return MARKERS[colorIndex];
  });

  // Group letters into words (keeping each letter's title index for timing),
  // so lines only wrap between words.
  const words: { ch: string; i: number }[][] = [[]];
  letters.forEach((ch, i) => (ch === " " ? words.push([]) : words[words.length - 1].push({ ch, i })));

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: fontSize * 0.35,
        maxWidth: 1600,
      }}
    >
      {words.map((word, w) => (
        <div key={w} style={{ display: "flex", whiteSpace: "nowrap" }}>
          {word.map(({ ch, i }) => {
            const t0 = start + i * perLetter;
            const reveal = interpolate(frame, [t0, t0 + perLetter], [100, 0], clamp);
            return (
              <span
                key={i}
                style={{
                  fontFamily: handFont,
                  fontSize,
                  lineHeight: 1.1,
                  color: colors[i],
                  clipPath: `inset(0 ${reveal}% 0 0)`,
                  rotate: `${(random(`r${seed}-${i}`) - 0.5) * 8}deg`,
                  translate: `0px ${(random(`y${seed}-${i}`) - 0.5) * fontSize * 0.12}px`,
                  scale: String(0.92 + random(`z${seed}-${i}`) * 0.16),
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// Hand-drawn wobbly underline that draws on.
const Scribble: React.FC<{ start: number; seed: number; color: string; width?: number | string; style?: React.CSSProperties }> = ({
  start,
  seed,
  color,
  width = 800,
  style,
}) => {
  const frame = useCurrentFrame();
  const pts = Array.from({ length: 9 }, (_, i) => {
    const x = 20 + i * 95;
    const y = 30 + (random(`u${seed}-${i}`) - 0.5) * 34;
    return `${i === 0 ? "M" : "L"}${x},${y}`;
  }).join(" ");
  const draw = interpolate(frame, [start, start + DARK_MARK_FRAMES], [1, 0], { ...clamp, easing: easeOut });
  return (
    <svg width={width} height={60} viewBox="0 0 800 60" preserveAspectRatio="none" style={style}>
      <path
        d={pts}
        fill="none"
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={draw}
      />
    </svg>
  );
};

const Paper: React.FC<ChapterCardProps> = ({ chapter, title, subtitle, seed }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const titleStart = PAPER_TITLE_START;
  const titleEnd = paperTitleEnd(title);

  return (
    <AbsoluteFill
      style={{
        // Slow top-down push-in over the desk.
        scale: String(interpolate(frame, [0, durationInFrames], [1.02, 1.1])),
        rotate: `${interpolate(frame, [0, durationInFrames], [-1.2, 0.4])}deg`,
      }}
    >
      <AbsoluteFill style={{ background: "#fbf6ec" }} />
      {/* Paper fiber texture */}
      <AbsoluteFill style={{ opacity: 0.35, mixBlendMode: "multiply" }}>
        <svg width="100%" height="100%">
          <filter id="paper">
            <feTurbulence type="fractalNoise" baseFrequency="0.02 0.4" numOctaves="3" seed={seed} />
            <feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0.6 0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#paper)" />
        </svg>
      </AbsoluteFill>
      {/* Lamp hotspot, top-left like the desk lamp */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(circle at 18% 12%, rgba(255,214,150,0.55), transparent 45%)",
        }}
      />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            fontFamily: handFont,
            fontSize: 64,
            color: "#3a2a1c",
            rotate: "-3deg",
            opacity: interpolate(frame, [4, 12], [0, 1], clamp),
          }}
        >
          {chapter}
        </div>
        {/* Shrink long titles so they stay within two lines. */}
        <MarkerTitle
          text={title}
          start={titleStart}
          seed={seed}
          fontSize={Math.round(interpolate(title.length, [10, 26], [200, 150], clamp))}
        />
        <Scribble start={titleEnd} seed={seed} color={MARKERS[(seed * 3) % MARKERS.length]} />
        <div
          style={{
            fontFamily: handFont,
            fontSize: 56,
            color: "#4a3a2c",
            opacity: interpolate(frame, [titleEnd + 8, titleEnd + 16], [0, 1], clamp),
            translate: `0px ${interpolate(frame, [titleEnd + 8, titleEnd + 16], [10, 0], { ...clamp, easing: easeOut })}px`,
          }}
        >
          {subtitle}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Where the text block sits in the frame, plus a slight tilt for the hand-placed feel.
const DARK_LAYOUTS = {
  left: { padding: "140px 180px", justify: "center", align: "flex-start", tilt: 0 },
  bottom: { padding: "140px 170px 150px", justify: "flex-end", align: "flex-start", tilt: -2 },
  right: { padding: "130px 150px", justify: "flex-start", align: "flex-end", tilt: 1.5 },
  center: { padding: "140px 160px", justify: "center", align: "center", tilt: 0 },
} as const;

// Small handwritten words popping one at a time in dark negative space.
const Dark: React.FC<ChapterCardProps> = ({ chapter, title, subtitle, footage, seed, layout, size, mark, accent }) => {
  const frame = useCurrentFrame();
  const words = title.split(/\s+/).filter(Boolean);
  const gap = DARK_WORD_GAP;
  const subStart = darkSubStart(title, mark);
  const L = DARK_LAYOUTS[layout];
  // "label: the rest" splits into a small lead line and the big words.
  const leadCount = words.findIndex((w) => w.endsWith(":")) + 1;
  const mainCount = words.length - leadCount;

  const word = (w: string, i: number, fontSize: number, color: string, jitter: number) => (
    <span
      key={i}
      style={{
        position: "relative",
        display: "inline-block",
        fontFamily: handFont,
        fontSize,
        lineHeight: 1,
        color,
        textShadow: "0 0 18px rgba(255,200,120,0.35)",
        // Hard pop on, no fade: reads as a hand cut.
        opacity: frame >= DARK_WORD_START + i * gap ? 1 : 0,
        translate: `0px ${(random(`d${seed}-${i}`) - 0.3) * jitter}px`,
        rotate: `${(random(`dr${seed}-${i}`) - 0.5) * 6}deg`,
      }}
    >
      {w}
      {i === mark ? (
        <Scribble
          start={darkMarkStart(title)}
          seed={seed}
          color={accent}
          width="112%"
          style={{ position: "absolute", left: "-6%", bottom: -fontSize * 0.28 }}
        />
      ) : null}
    </span>
  );

  return (
    <AbsoluteFill style={{ background: "#0c0806" }}>
      {footage ? (
        <AbsoluteFill style={{ filter: "brightness(0.45) sepia(0.35) saturate(1.2)" }}>
          <Video src={staticFile(footage)} muted objectFit="cover" style={{ width: "100%", height: "100%" }} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill
        style={{
          padding: L.padding,
          flexDirection: "column",
          justifyContent: L.justify,
          alignItems: L.align,
          textAlign: layout === "right" ? "right" : layout === "center" ? "center" : "left",
          gap: 36,
          rotate: `${L.tilt}deg`,
        }}
      >
        {chapter ? (
          <div
            style={{
              fontFamily: handFont,
              fontSize: 48,
              color: "#c9b48f",
              opacity: interpolate(frame, [2, 8], [0, 0.85], clamp),
            }}
          >
            {chapter}
          </div>
        ) : null}
        {leadCount > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: size * 0.25, justifyContent: L.align }}>
            {words.slice(0, leadCount).map((w, i) => word(w, i, Math.round(size * 0.42), "#c9b48f", 12))}
          </div>
        ) : null}
        {/* Words stagger along a loose diagonal, like "we're … all … ears". */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: size * 0.6,
            rowGap: mainCount > 4 ? 70 : 30,
            alignItems: "baseline",
            justifyContent: L.align,
          }}
        >
          {words.slice(leadCount).map((w, j) => word(w, leadCount + j, size, "#f1e2b8", mainCount > 4 ? 40 : 90))}
        </div>
        {subtitle ? (
          <div
            style={{
              fontFamily: handFont,
              fontSize: 56,
              color: "#a8977a",
              opacity: frame >= subStart ? 0.9 : 0,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const ChapterCard: React.FC<ChapterCardProps> = (props) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();

  // Gate weave: a few px of jitter, updated every other frame.
  const step = Math.floor(frame / 2);
  const weaveX = (random(`wx${step}`) - 0.5) * 3;
  const weaveY = (random(`wy${step}`) - 0.5) * 3;

  // Rounded "tunnel" iris: opens at the start, closes at the end.
  const open = interpolate(frame, [0, 12], [0, 1], { ...clamp, easing: easeOut });
  const close = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {
    ...clamp,
    easing: Easing.in(Easing.cubic),
  });
  const iris = Math.min(open, close);
  const irisW = width * 1.25 * iris;
  const irisH = height * 1.35 * iris;

  const washColor = props.wash === "red" ? "#c0180f" : "#1c2fd1";
  const wash =
    props.wash === "none"
      ? 0
      : interpolate(frame, [durationInFrames - 22, durationInFrames - 12], [0, 0.75], clamp);

  return (
    <AbsoluteFill style={{ background: "black" }}>
      {props.sound ? <PenSound cues={penCues(props)} /> : null}
      <AbsoluteFill
        style={{
          translate: `${weaveX}px ${weaveY}px`,
          clipPath: `inset(${(height - irisH) / 2}px ${(width - irisW) / 2}px round ${Math.max(irisW, irisH) * 0.3}px)`,
        }}
      >
        {props.variant === "paper" ? <Paper {...props} /> : <Dark {...props} />}
        {/* Lit-room wash: glow behind, then color everything like a gel on the lamp. */}
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at 50% 55%, ${washColor}, transparent 80%)`,
            opacity: wash,
            mixBlendMode: "screen",
          }}
        />
        <AbsoluteFill style={{ background: washColor, opacity: wash * 0.8, mixBlendMode: "multiply" }} />
        <Grade />
        <Grain opacity={0.28} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
