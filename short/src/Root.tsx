import "./index.css";
import { Composition, Folder } from "remotion";
import { Short } from "./Short";
import { FPS, TOTAL_MS } from "./edit";
import { ChapterCard, chapterCardSchema, chapterDuration } from "./ChapterCard";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Short"
        component={Short}
        durationInFrames={Math.round((TOTAL_MS / 1000) * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Folder name="Chapters">
        <Composition
          id="ChapterPaper"
          component={ChapterCard}
          schema={chapterCardSchema}
          calculateMetadata={({ props }) => ({ durationInFrames: chapterDuration(props) })}
          durationInFrames={120}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            variant: "paper" as const,
            chapter: "chapter 01",
            title: "The Idea",
            subtitle: "where it all starts",
            wash: "none" as const,
            footage: "",
            seed: 3,
            sound: true,
          }}
        />
        <Composition
          id="ChapterDark"
          component={ChapterCard}
          schema={chapterCardSchema}
          calculateMetadata={({ props }) => ({ durationInFrames: chapterDuration(props) })}
          durationInFrames={105}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            variant: "dark" as const,
            chapter: "chapter 02",
            title: "we're all ears",
            subtitle: "listening before building",
            wash: "red" as const,
            footage: "",
            seed: 7,
            sound: true,
          }}
        />
      </Folder>
    </>
  );
};
