export type TranscriptSegment = {
  id: string;
  start: number;
  end: number;
  text: string;
};

export type TranscriptWord = {
  text: string;
  start: number;
  end: number;
};

export type Marker = {
  id: string;
  time: number;
  label: string;
  color: string;
};

export type Clip = {
  id: string;
  name: string;
  in: number;
  out: number;
  animation: ClipAnimation;
};

export type AnimationPresetId =
  | "none"
  | "fade"
  | "slide"
  | "zoom-pop"
  | "zoom-drift"
  | "blur-reveal"
  | "whip-pan"
  | "spin"
  | "wipe"
  | "glitch"
  | "light-flash";

export type AnimationDirection = "left" | "right" | "up" | "down";

export type ClipAnimationSide = {
  preset: AnimationPresetId;
  duration: number;
  intensity: number;
  direction: AnimationDirection;
  blur: number;
  color: string;
};

export type ClipAnimation = {
  in: ClipAnimationSide;
  out: ClipAnimationSide;
};

export type LocalVideoRef = {
  id: string;
  name: string;
  size: number;
  lastModified: number;
  duration: number;
  handleKey?: string;
};

export type CaptionStyle = {
  enabled: boolean;
  fontSize: number;
  color: string;
  background: string;
};

export type VideoDoc = {
  source: LocalVideoRef | null;
  transcript: TranscriptSegment[];
  words: TranscriptWord[];
  markers: Marker[];
  clips: Clip[];
  captions: CaptionStyle;
};

export type VideoStudioWorkspace = {
  app: "video-studio-local";
  version: 1;
  updatedAt: string;
  doc: VideoDoc;
  sources: LocalVideoRef[];
};
