import type { AgentToolSchema } from '../../tool-schema';

export const HIGHLIGHT_TOOL_SCHEMAS: AgentToolSchema[] = [
  {
    name: 'find_highlights',
    description:
      'Create short-form highlights from long-form content: read the word-level transcript of a timeline clip, use an LLM to select the strongest self-contained moments, duplicate each into a vertical sequence (default 9:16), and trim it to the selected frame range. The clip must be transcribed first with transcribe_track. Returns each sequence id, title, and frame range. Falls back to information-density heuristics if LLM selection fails. With `ranges` the caller picks the moments: no LLM and no transcript needed, every clip is frame-trimmed, so it also works on cut / rough-cut timelines with many pieces; edges snap to the nearest word boundary within 0.4 s.',
    input_schema: {
      type: 'object',
      properties: {
        count: { type: 'integer', description: 'Number of short videos to create; default 3.' },
        ratio: { type: 'string', enum: ['9:16', '16:9', '1:1', '4:3', '3:4'], description: 'Short-video canvas ratio; default 9:16.' },
        topic: { type: 'string', description: 'Optional: select only highlights related to this topic.' },
        instruction: { type: 'string', description: 'Optional selection preference, such as strongest emotional conflict or moments containing data points.' },
        itemId: { type: 'string', description: 'Optional transcribed video/audio clip; defaults to the clip with the most words.' },
        minSeconds: { type: 'number', description: 'Minimum duration per highlight; default 3 seconds.' },
        maxSeconds: { type: 'number', description: 'Maximum duration per highlight; default 60 seconds.' },
        ranges: {
          type: 'array',
          maxItems: 10,
          description: 'Optional caller-picked shorts, one timeline each, in ABSOLUTE frames/seconds of the source timeline (the numbers read_transcript and read_timeline report). Each range is 1–180 s; overlaps are allowed. When set, count/topic/instruction/itemId/minSeconds/maxSeconds are ignored.',
          items: {
            type: 'object',
            properties: {
              startSeconds: { type: 'number' },
              endSeconds: { type: 'number' },
              startFrame: { type: 'integer', description: 'Wins over startSeconds.' },
              endFrame: { type: 'integer', description: 'Exclusive; wins over endSeconds.' },
              title: { type: 'string', description: 'Timeline name for this short.' },
              reason: { type: 'string', description: 'Why this moment works; echoed back.' },
            },
            required: ['title'],
          },
        },
        timelineId: { type: 'string', description: 'With ranges: source timeline; default the active one.' },
        snapToWords: { type: 'boolean', description: 'With ranges: snap edges to word boundaries within 0.4 s; default true.' },
      },
    },
  },
];

export const HIGHLIGHT_TOOL_NAMES = new Set(HIGHLIGHT_TOOL_SCHEMAS.map((t) => t.name));
