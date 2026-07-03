import { currentCaption, type VideoDoc } from "../state";

type Props = {
  doc: VideoDoc;
  currentTime: number;
};

export function CaptionOverlay({ doc, currentTime }: Props) {
  if (!doc.captions.enabled) return null;
  const caption = currentCaption(doc, currentTime);
  if (!caption) return null;

  return (
    <div className="caption-overlay" aria-live="polite">
      <span
        style={{
          color: doc.captions.color,
          background: doc.captions.background,
          fontSize: doc.captions.fontSize,
        }}
      >
        {caption.text}
      </span>
    </div>
  );
}
