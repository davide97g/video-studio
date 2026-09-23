// Gawx-style chapter card (ported from the pre-fork Remotion short): pure
// schema + timing. The visuals live in ChapterCard.tsx and read the same
// timing so pen sounds land on the frames where letters are drawn.
import { z } from 'zod';
import type { NativeTemplateMeta } from '../types';

export const chapterCardSchema = z.object({
  variant: z.enum(['paper', 'dark']).describe('Style: paper (desk) or dark (words in negative space)'),
  chapter: z.string().describe('Small label above the title, e.g. "capitolo 02"'),
  title: z.string().describe('Title; dark variant: "lead: rest" puts the lead on its own small line'),
  subtitle: z.string().describe('Line under the title (empty to skip)'),
  // Mood wash that floods the frame before the cut out ("none" to skip).
  wash: z.enum(['none', 'red', 'blue']).describe('Colour wash before the cut out'),
  // Optional clip shown behind the dark variant (darkened).
  footage: z.string().describe('Dark only: background video (/media/uploads/… or public path)'),
  seed: z.number().describe('Randomness seed for colours, wobble and pen takes'),
  // Pen-on-paper scratch synced to the writing.
  sound: z.boolean().describe('Pen sound synced to the writing'),
  // Dark only: where the words sit and how big they are.
  layout: z.enum(['left', 'bottom', 'right', 'center']).describe('Dark only: text position'),
  size: z.number().describe('Dark only: word size in px'),
  // Dark only: title word index that gets a hand-drawn underline (-1 for none).
  mark: z.number().describe('Dark only: title word index to underline (-1 = none)'),
  // Dark only: the one extra color, used by the underline.
  accent: z.string().describe('Dark only: underline colour'),
});

export type ChapterCardProps = z.infer<typeof chapterCardSchema>;

// Shared timing so the sound cues land on the same frames as the visuals.
export const PAPER_TITLE_START = 14;
// One real marker stroke is ~0.3s, so a letter gets 4 frames to write on.
export const PER_LETTER = 4;
export const DARK_WORD_START = 12;
export const DARK_WORD_GAP = 9;
// The underline goes in once the last word has landed.
export const DARK_MARK_FRAMES = 14;

export const paperTitleEnd = (title: string) => PAPER_TITLE_START + [...title].length * PER_LETTER;
export const darkWordCount = (title: string) => title.split(/\s+/).filter(Boolean).length;
export const darkMarkStart = (title: string) => DARK_WORD_START + (darkWordCount(title) - 1) * DARK_WORD_GAP + 8;
export const darkSubStart = (title: string, mark: number) =>
  mark >= 0
    ? darkMarkStart(title) + DARK_MARK_FRAMES + 4
    : DARK_WORD_START + darkWordCount(title) * DARK_WORD_GAP + 6;

// Title length drives the card length; short titles keep the default hold.
export const chapterDuration = ({ variant, title, mark }: Pick<ChapterCardProps, 'variant' | 'title' | 'mark'>) =>
  variant === 'paper'
    ? Math.max(120, paperTitleEnd(title) + 30 + 45)
    : Math.max(105, darkSubStart(title, mark) + 55);

export const CHAPTER_CARD: NativeTemplateMeta<typeof chapterCardSchema> = {
  id: 'chapter-card',
  name: 'Hand-written Chapter Card',
  category: 'chapters',
  description: 'Hand-written chapter intro with pen sound. paper = marker letters on a lit desk; dark = words popping in negative space, optional underline and background footage. Length follows the title.',
  width: 1920,
  height: 1080,
  fps: 30,
  schema: chapterCardSchema,
  defaultProps: {
    variant: 'dark',
    chapter: 'capitolo 01',
    title: "l'idea",
    subtitle: '',
    wash: 'none',
    footage: '',
    seed: 3,
    sound: true,
    layout: 'left',
    size: 150,
    mark: -1,
    accent: '#e8892c',
  },
  durationFor: chapterDuration,
  fieldTypes: { accent: 'color', footage: 'video' },
};
