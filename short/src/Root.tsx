import "./index.css";
import { Composition, Folder } from "remotion";
import { Short } from "./Short";
import { FPS, TOTAL_MS } from "./edit";
import { ChapterCard, chapterCardSchema, chapterDuration } from "./ChapterCard";

// Same look as the "qualche giorno prima" card: cream on black, one accent for the underline.
const DARK_CARDS = [
  {
    id: "Capitolo02Progettazione",
    props: {
      title: "progettazione: brainstorming su carta con l'AI",
      layout: "bottom" as const,
      size: 130,
      mark: 3, // carta
      accent: "#e8892c",
      seed: 11,
    },
  },
  {
    id: "Capitolo03Prodotto",
    props: {
      title: "realizzare il prodotto: stampante 3d + app iOS",
      layout: "right" as const,
      size: 160,
      mark: 7, // iOS
      accent: "#e8892c",
      seed: 23,
    },
  },
  {
    id: "Capitolo04Perche",
    props: {
      title: "perchè ricreare un prodotto: un nuovo approccio",
      layout: "center" as const,
      size: 210,
      mark: 5, // nuovo
      accent: "#e8892c",
      seed: 5,
    },
  },
];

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
            layout: "left" as const,
            size: 150,
            mark: -1,
            accent: "#f1e2b8",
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
            layout: "left" as const,
            size: 150,
            mark: -1,
            accent: "#f1e2b8",
          }}
        />
        {DARK_CARDS.map((card) => (
          <Composition
            key={card.id}
            id={card.id}
            component={ChapterCard}
            schema={chapterCardSchema}
            calculateMetadata={({ props }) => ({ durationInFrames: chapterDuration(props) })}
            durationInFrames={105}
            fps={30}
            width={1920}
            height={1080}
            defaultProps={{
              variant: "dark" as const,
              chapter: "",
              subtitle: "",
              wash: "none" as const,
              footage: "",
              sound: true,
              ...card.props,
            }}
          />
        ))}
      </Folder>
    </>
  );
};
