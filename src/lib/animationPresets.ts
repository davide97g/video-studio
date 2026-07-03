import type { CSSProperties } from "react";

export const ANIMATION_PRESET_IDS = [
  "none",
  "fade",
  "slide",
  "zoom-pop",
  "zoom-drift",
  "blur-reveal",
  "whip-pan",
  "spin",
  "wipe",
  "glitch",
  "light-flash",
] as const;

export type AnimationPresetId = (typeof ANIMATION_PRESET_IDS)[number];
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

export type AnimationPreset = {
  id: AnimationPresetId;
  label: string;
  description: string;
  params: Array<keyof Omit<ClipAnimationSide, "preset">>;
  defaults: ClipAnimationSide;
};

export type AnimationPreviewStyle = {
  video: CSSProperties;
  overlay: CSSProperties | null;
};

const DEFAULT_COLOR = "#ffffff";

export const ANIMATION_PRESETS: AnimationPreset[] = [
  preset("none", "None", "No animation.", []),
  preset("fade", "Fade", "Classic opacity fade.", ["duration"]),
  preset("slide", "Slide", "Slide from an edge with a soft ease.", ["duration", "intensity", "direction"]),
  preset("zoom-pop", "Zoom Pop", "Quick scale with overshoot energy.", ["duration", "intensity"]),
  preset("zoom-drift", "Zoom Drift", "Slow cinematic push with a slight offset.", ["duration", "intensity", "direction"]),
  preset("blur-reveal", "Blur Reveal", "Defocus into a clean frame.", ["duration", "intensity", "blur"]),
  preset("whip-pan", "Whip Pan", "Fast lateral movement with motion blur.", ["duration", "intensity", "direction", "blur"]),
  preset("spin", "Spin", "Small rotation settling into place.", ["duration", "intensity"]),
  preset("wipe", "Wipe", "Directional crop reveal.", ["duration", "direction"]),
  preset("glitch", "Glitch", "Jittery digital hit.", ["duration", "intensity", "color"]),
  preset("light-flash", "Light Flash", "Bright flash wash with tint.", ["duration", "intensity", "color"]),
];

const PRESET_BY_ID = new Map(ANIMATION_PRESETS.map((presetDef) => [presetDef.id, presetDef]));

export function defaultClipAnimation(): ClipAnimation {
  return {
    in: defaultAnimationSide("none"),
    out: defaultAnimationSide("none"),
  };
}

export function defaultAnimationSide(presetId: AnimationPresetId): ClipAnimationSide {
  return { ...getPreset(presetId).defaults };
}

export function normalizeClipAnimation(value: unknown): ClipAnimation {
  const candidate = value as Partial<ClipAnimation> | null | undefined;
  return {
    in: normalizeAnimationSide(candidate?.in),
    out: normalizeAnimationSide(candidate?.out),
  };
}

export function normalizeAnimationSide(value: unknown): ClipAnimationSide {
  const candidate = value as Partial<ClipAnimationSide> | null | undefined;
  const presetId = isAnimationPresetId(candidate?.preset) ? candidate.preset : "none";
  const defaults = getPreset(presetId).defaults;
  return {
    preset: presetId,
    duration: clampNumber(candidate?.duration, 0.1, 4, defaults.duration),
    intensity: clampNumber(candidate?.intensity, 0, 2, defaults.intensity),
    direction: isAnimationDirection(candidate?.direction) ? candidate.direction : defaults.direction,
    blur: clampNumber(candidate?.blur, 0, 40, defaults.blur),
    color: typeof candidate?.color === "string" && candidate.color.trim() ? candidate.color : defaults.color,
  };
}

export function animationSideWithPreset(current: ClipAnimationSide, presetId: AnimationPresetId): ClipAnimationSide {
  const nextDefaults = defaultAnimationSide(presetId);
  return {
    ...nextDefaults,
    direction: current.direction,
    color: current.color,
  };
}

export function getPreset(presetId: AnimationPresetId): AnimationPreset {
  return PRESET_BY_ID.get(presetId) ?? PRESET_BY_ID.get("none")!;
}

export function getClipAnimationPreviewStyle(
  animation: ClipAnimation,
  clipIn: number,
  clipOut: number,
  currentTime: number,
): AnimationPreviewStyle {
  const inProgress = sideProgress(animation.in, currentTime - clipIn, true);
  const outProgress = sideProgress(animation.out, clipOut - currentTime, false);
  const active = outProgress ?? inProgress;
  if (!active) return { video: {}, overlay: null };
  return styleForSide(active.side, active.progress, active.entering);
}

function preset(
  id: AnimationPresetId,
  label: string,
  description: string,
  params: Array<keyof Omit<ClipAnimationSide, "preset">>,
): AnimationPreset {
  return {
    id,
    label,
    description,
    params,
    defaults: {
      preset: id,
      duration: id === "none" ? 0.5 : 0.7,
      intensity: 1,
      direction: "left",
      blur: id === "blur-reveal" || id === "whip-pan" ? 18 : 0,
      color: DEFAULT_COLOR,
    },
  };
}

function sideProgress(
  side: ClipAnimationSide,
  elapsed: number,
  entering: boolean,
): { side: ClipAnimationSide; progress: number; entering: boolean } | null {
  if (side.preset === "none" || side.duration <= 0 || elapsed < 0 || elapsed > side.duration) return null;
  const linear = clampNumber(elapsed / side.duration, 0, 1, 0);
  return { side, progress: entering ? easeOutCubic(linear) : 1 - easeInCubic(linear), entering };
}

function styleForSide(side: ClipAnimationSide, progress: number, entering: boolean): AnimationPreviewStyle {
  const inverse = 1 - progress;
  const move = 120 * side.intensity * inverse;
  const scalePop = entering ? 1 + 0.12 * side.intensity * Math.sin(progress * Math.PI) : 1 - 0.08 * side.intensity * inverse;
  const base: CSSProperties = {
    opacity: side.preset === "fade" ? progress : undefined,
    transformOrigin: "center",
    transition: "none",
  };

  switch (side.preset) {
    case "none":
      return { video: {}, overlay: null };
    case "fade":
      return { video: base, overlay: null };
    case "slide":
      return { video: { ...base, transform: `translate3d(${axisX(side.direction, move)}px, ${axisY(side.direction, move)}px, 0)` }, overlay: null };
    case "zoom-pop":
      return { video: { ...base, transform: `scale(${scalePop})` }, overlay: null };
    case "zoom-drift":
      return {
        video: {
          ...base,
          transform: `translate3d(${axisX(side.direction, move * 0.35)}px, ${axisY(side.direction, move * 0.35)}px, 0) scale(${1 + 0.08 * side.intensity * progress})`,
        },
        overlay: null,
      };
    case "blur-reveal":
      return { video: { ...base, filter: `blur(${side.blur * inverse}px)`, transform: `scale(${1 + 0.04 * inverse})` }, overlay: null };
    case "whip-pan":
      return {
        video: {
          ...base,
          filter: `blur(${Math.max(side.blur * inverse, 0)}px)`,
          transform: `translate3d(${axisX(side.direction, move * 1.8)}px, ${axisY(side.direction, move * 1.8)}px, 0) skewX(${axisX(side.direction, 10 * inverse)}deg)`,
        },
        overlay: null,
      };
    case "spin":
      return { video: { ...base, transform: `rotate(${(entering ? -1 : 1) * 24 * side.intensity * inverse}deg) scale(${scalePop})` }, overlay: null };
    case "wipe":
      return { video: { ...base, clipPath: wipeClipPath(side.direction, progress) }, overlay: null };
    case "glitch":
      return {
        video: {
          ...base,
          filter: `saturate(${1 + side.intensity * inverse}) contrast(${1 + 0.35 * inverse})`,
          transform: `translate3d(${Math.sin(progress * 55) * 10 * side.intensity * inverse}px, ${Math.cos(progress * 35) * 5 * side.intensity * inverse}px, 0)`,
        },
        overlay: { background: side.color, opacity: 0.22 * inverse, mixBlendMode: "screen" },
      };
    case "light-flash":
      return {
        video: { ...base, filter: `brightness(${1 + 1.2 * side.intensity * inverse})` },
        overlay: { background: side.color, opacity: 0.5 * inverse, mixBlendMode: "screen" },
      };
    default: {
      const exhaustive: never = side.preset;
      return exhaustive;
    }
  }
}

function axisX(direction: AnimationDirection, amount: number): number {
  if (direction === "left") return -amount;
  if (direction === "right") return amount;
  return 0;
}

function axisY(direction: AnimationDirection, amount: number): number {
  if (direction === "up") return -amount;
  if (direction === "down") return amount;
  return 0;
}

function wipeClipPath(direction: AnimationDirection, progress: number): string {
  const hidden = 100 - progress * 100;
  if (direction === "left") return `inset(0 0 0 ${hidden}%)`;
  if (direction === "right") return `inset(0 ${hidden}% 0 0)`;
  if (direction === "up") return `inset(${hidden}% 0 0 0)`;
  return `inset(0 0 ${hidden}% 0)`;
}

function isAnimationPresetId(value: unknown): value is AnimationPresetId {
  return typeof value === "string" && ANIMATION_PRESET_IDS.includes(value as AnimationPresetId);
}

function isAnimationDirection(value: unknown): value is AnimationDirection {
  return value === "left" || value === "right" || value === "up" || value === "down";
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function easeOutCubic(value: number): number {
  return 1 - (1 - value) ** 3;
}

function easeInCubic(value: number): number {
  return value ** 3;
}
