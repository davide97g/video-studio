import { useEffect, useRef } from "react";
import { getClipAnimationPreviewStyle } from "../lib/animationPresets";
import type { VideoDoc } from "../state";
import { CaptionOverlay } from "./CaptionOverlay";

type Props = {
  doc: VideoDoc;
  videoUrl: string | null;
  currentTime: number;
  setCurrentTime: (time: number) => void;
  selectedClipId: string | null;
};

export function VideoPlayer({ doc, videoUrl, currentTime, setCurrentTime, selectedClipId }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const clip = doc.clips.find((candidate) => candidate.id === selectedClipId && currentTime >= candidate.in && currentTime <= candidate.out)
    ?? doc.clips.find((candidate) => currentTime >= candidate.in && currentTime <= candidate.out);
  const preview = clip ? getClipAnimationPreviewStyle(clip.animation, clip.in, clip.out, currentTime) : { video: {}, overlay: null };

  useEffect(() => {
    const video = videoRef.current;
    if (!video || Math.abs(video.currentTime - currentTime) < 0.25) return;
    video.currentTime = currentTime;
  }, [currentTime]);

  if (!videoUrl) {
    return (
      <div className="video-empty">
        <strong>Nessun video aperto</strong>
        <span>Apri un file locale per iniziare. Il media resta sul tuo filesystem.</span>
      </div>
    );
  }

  return (
    <div className="video-frame">
      <video
        ref={videoRef}
        src={videoUrl}
        controls
        playsInline
        style={preview.video}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onSeeked={(event) => setCurrentTime(event.currentTarget.currentTime)}
      />
      {preview.overlay && <div className="animation-preview-overlay" style={preview.overlay} />}
      <CaptionOverlay doc={doc} currentTime={currentTime} />
    </div>
  );
}
