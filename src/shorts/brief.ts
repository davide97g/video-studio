// Fork: the brief of the "Crea short/reel" workflow. The dialog fills it, the
// yt-shorts skill (src/agent/skills/yt-shorts, also linked for Claude Code)
// reads it from the <shorts_brief> block of the chat message. Option ids are a
// contract with references/brief.md (brief.verify.ts guards the drift).
import type { ProjectDoc } from '../editor/types';
import type { t as translate } from '../i18n/locale';

export const YT_SHORTS_SKILL_ID = '11111111-1240-4000-8000-000000000016';

export const SHORTS_FORMATS = ['youtube-short', 'instagram-reel', 'both'] as const;
export const SHORTS_DURATIONS = ['15-30', '30-45', '45-60', '60-90'] as const;
export const SHORTS_TONES = ['informativo', 'energico', 'ironico', 'emozionale', 'hook-forte'] as const;
export const SHORTS_SUBTITLES = ['bold-outline', 'tiktok', 'submagic', 'story', 'off'] as const;
export const SHORTS_EFFECTS = ['auto-reframe', 'punch-in-zoom', 'hook-title', 'sfx', 'transitions', 'music'] as const;
export const SHORTS_CTAS = ['none', 'iscriviti', 'video-completo', 'commenta'] as const;
export const SHORTS_MAX_COUNT = 5;

export type ShortsFormat = typeof SHORTS_FORMATS[number];
export type ShortsDuration = typeof SHORTS_DURATIONS[number];
export type ShortsTone = typeof SHORTS_TONES[number];
export type ShortsSubtitles = typeof SHORTS_SUBTITLES[number];
export type ShortsEffect = typeof SHORTS_EFFECTS[number];
export type ShortsCta = typeof SHORTS_CTAS[number];

export interface ShortsSource {
  kind: 'timeline' | 'asset';
  id: string;
  name: string;
}

export interface ShortsBrief {
  version: 1;
  format: ShortsFormat;
  count: number;
  duration: ShortsDuration;
  tone: ShortsTone;
  subtitles: ShortsSubtitles;
  wordHighlight: boolean;
  effects: ShortsEffect[];
  source: ShortsSource;
  topic: string;
  cta: ShortsCta;
}

export const SHORTS_BRIEF_DEFAULTS: Omit<ShortsBrief, 'source'> = {
  version: 1,
  format: 'youtube-short',
  count: 3,
  duration: '30-45',
  tone: 'informativo',
  subtitles: 'bold-outline',
  wordHighlight: true,
  effects: ['auto-reframe', 'punch-in-zoom', 'hook-title'],
  topic: '',
  cta: 'none',
};

/** UI labels (Chinese keys, translated with t() at render time). */
export const SHORTS_LABELS: Record<ShortsFormat | ShortsTone | ShortsSubtitles | ShortsEffect | ShortsCta, string> = {
  'youtube-short': 'YouTube 短视频',
  'instagram-reel': 'Instagram Reel',
  both: '两者都要',
  informativo: '知识型',
  energico: '有活力',
  ironico: '幽默讽刺',
  emozionale: '走心',
  'hook-forte': '强钩子',
  'bold-outline': '粗描边',
  tiktok: '短视频撞色',
  submagic: '绿底堆叠',
  story: '故事黄高亮',
  off: '不加字幕',
  'auto-reframe': '人脸自动构图',
  'punch-in-zoom': '重点推近',
  'hook-title': '开头钩子标题',
  sfx: '音效',
  transitions: '转场',
  music: '背景音乐',
  none: '无',
  iscriviti: '订阅引导',
  'video-completo': '看完整视频',
  commenta: '引导评论',
};

type SourceDoc = Pick<ProjectDoc, 'timelines' | 'assets' | 'activeTimelineId'>;
type SourceTimeline = SourceDoc['timelines'][number];

function transcribedVideos(tl: SourceTimeline) {
  return tl.items.filter((it) => it.kind === 'video' && (it.transcript?.length ?? 0) > 0);
}

/** A rough cut: one source split into several pieces, or chapter cards on top. */
function looksRoughCut(tl: SourceTimeline): boolean {
  const pieces = new Map<string, number>();
  for (const it of transcribedVideos(tl)) if (it.src) pieces.set(it.src, (pieces.get(it.src) ?? 0) + 1);
  return [...pieces.values()].some((n) => n > 1)
    || tl.items.some((it) => it.kind === 'motion-graphic' && it.code?.startsWith('native:chapter-card') === true);
}

/** Landscape (not already a short) and transcribed: a timeline shorts can be cut from. */
function isLongTimeline(tl: SourceTimeline): boolean {
  return !tl.hidden && tl.width >= tl.height && transcribedVideos(tl).length > 0;
}

/** Every timeline or pool video the dialog can offer, best candidates first. */
export function shortsSourceOptions(doc: SourceDoc): ShortsSource[] {
  const timelines = [...doc.timelines]
    .filter(isLongTimeline)
    .sort((a, b) => Number(looksRoughCut(b)) - Number(looksRoughCut(a))
      || Number(b.id === doc.activeTimelineId) - Number(a.id === doc.activeTimelineId)
      || a.order - b.order)
    .map((tl): ShortsSource => ({ kind: 'timeline', id: tl.id, name: tl.name }));
  const assets = doc.assets
    .filter((a) => a.kind === 'video')
    .sort((a, b) => b.durationInFrames - a.durationInFrames)
    .map((a): ShortsSource => ({ kind: 'asset', id: a.id, name: a.name }));
  return [...timelines, ...assets];
}

/** Rough-cut timeline, else the active transcribed timeline, else the longest pool video. */
export function defaultShortsSource(doc: SourceDoc): ShortsSource | null {
  return shortsSourceOptions(doc)[0] ?? null;
}

/** Clamp untrusted / stale values (restored drafts, old option ids) to a valid brief. */
export function normalizeShortsBrief(brief: Omit<ShortsBrief, 'version'> & { version?: number }): ShortsBrief {
  const pick = <T extends string>(all: readonly T[], value: string, fallback: T): T =>
    (all as readonly string[]).includes(value) ? value as T : fallback;
  const d = SHORTS_BRIEF_DEFAULTS;
  const effects = brief.effects.filter((e) => (SHORTS_EFFECTS as readonly string[]).includes(e));
  return {
    version: 1,
    format: pick(SHORTS_FORMATS, brief.format, d.format),
    count: Math.min(SHORTS_MAX_COUNT, Math.max(1, Math.round(Number(brief.count) || d.count))),
    duration: pick(SHORTS_DURATIONS, brief.duration, d.duration),
    tone: pick(SHORTS_TONES, brief.tone, d.tone),
    subtitles: pick(SHORTS_SUBTITLES, brief.subtitles, d.subtitles),
    wordHighlight: brief.wordHighlight !== false,
    effects: [...new Set(effects)],
    source: brief.source,
    topic: brief.topic.trim().slice(0, 300),
    cta: pick(SHORTS_CTAS, brief.cta, d.cta),
  };
}

/** Chat message for the agent: a readable line for the user, then the machine brief. */
export function briefToAgentMessage(brief: ShortsBrief, t: typeof translate): string {
  const summary = t('从「{source}」剪 {count} 条竖屏短视频（{format}，每条 {duration} 秒，风格：{tone}）。', {
    source: brief.source.name,
    count: brief.count,
    format: t(SHORTS_LABELS[brief.format]),
    duration: brief.duration.replace('-', '–'),
    tone: t(SHORTS_LABELS[brief.tone]),
  });
  return `${summary}\n\n<shorts_brief>${JSON.stringify(normalizeShortsBrief(brief))}</shorts_brief>\n\n${t('按 yt-shorts 技能执行。')}`;
}

/** Inverse of briefToAgentMessage's machine block (tests, and agents that want to double-check). */
export function parseShortsBrief(message: string): ShortsBrief | null {
  const match = /<shorts_brief>([\s\S]*?)<\/shorts_brief>/.exec(message);
  if (!match) return null;
  try {
    return normalizeShortsBrief(JSON.parse(match[1]));
  } catch {
    return null;
  }
}
