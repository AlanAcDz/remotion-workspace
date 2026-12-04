import type { ReactNode } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { PosDemoProps, Sfx } from "../template/schema";
import { TwoLineNoteEndCard } from "./cual-falta";
import {
  ARYA,
  Capsule,
  centered,
  CORAL,
  POPPINS,
  ramp,
  ShortFrame,
  TEAL,
  useSeconds,
} from "./shared";

/**
 * "¿Qué sigue?": a complete-the-sequence game. Frame 0 already shows Arya's
 * face, her dose times as tiles with one missing, three answers and a draining
 * timer. Time up flips the missing tile, then two real app stills show the
 * app already had that time scheduled, and Arya's face asks for comments.
 */

/** Screenshots are 1398 px wide (the simulator's outer panel at 3x). */
const SOURCE_WIDTH = 1398;
const FACE = { top: 236, size: 230 } as const;
const TITLE_TOP = 486;
const BAR = { top: 706, height: 26, width: 740 } as const;
const TILES = { top: 770, width: 180, height: 200, gap: 20 } as const;
const OPTIONS = { top: 1024, width: 740, height: 128, gap: 26 } as const;
const HEADLINE_BAND = { top: 220, height: 330 } as const;
const APP_CARD = { top: 600, width: 840 } as const;
const GREEN = "#2E9E6B";
/** Deeper coral, so the "?" reads on its pale tile. */
const DEEP_CORAL = "#E07A55";

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A screenshot of the app, cropped to a source rectangle and ringed at one row. */
interface Still {
  src: string;
  crop: Rect;
  ring: Rect;
}

interface AppShot {
  from: number;
  line: string;
  still: Still;
  /** Seconds after `from` when the ring lands. */
  ringAt: number;
}

/** A type alias, not an interface: Remotion needs it assignable to Record<string, unknown>. */
export type QueSigueProps = {
  face: string;
  question: string;
  timerLabel: string;
  /** The visible sequence; `null` is the missing tile. */
  sequence: (string | null)[];
  options: string[];
  answer: number;
  timeUpAt: number;
  reveal: string;
  revealSub: string;
  shots: AppShot[];
  /** Small line under both app shots. */
  appNote: string;
  reactAt: number;
  react: {
    photo: string;
    question: string;
    bubble: string;
    bubbleAt: number;
    sub: string;
  };
  cta: PosDemoProps["cta"];
  end: number;
  music: PosDemoProps["music"];
  sfx: Sfx[];
};

export function QueSigue(props: QueSigueProps) {
  const sec = useSeconds();
  const appFrom = props.shots[0].from;

  return (
    <ShortFrame
      background={ARYA.colors.background}
      music={props.music}
      duckAt={props.cta.from}
      sfx={props.sfx}
    >
      <Sequence name="Juego" durationInFrames={sec(appFrom)}>
        <Game {...props} />
      </Sequence>

      {props.shots.map((shot, index) => {
        const to = props.shots[index + 1]?.from ?? props.reactAt;

        return (
          <Sequence
            key={shot.still.src}
            name={`App ${index + 1}`}
            from={sec(shot.from)}
            durationInFrames={sec(to - shot.from)}
          >
            <AppBeat shot={shot} />
          </Sequence>
        );
      })}

      <Sequence
        name="Nota app"
        from={sec(appFrom)}
        durationInFrames={sec(props.reactAt - appFrom)}
      >
        <AppNote text={props.appNote} />
      </Sequence>

      <Sequence
        name="Reacción"
        from={sec(props.reactAt)}
        // Stays under the end card's 6-frame fade, so no frame shows bare cream.
        durationInFrames={sec(props.cta.from - props.reactAt) + 6}
      >
        <Reaction
          {...props.react}
          bubbleAt={sec(props.react.bubbleAt - props.reactAt)}
        />
      </Sequence>

      <Sequence name="CTA" from={sec(props.cta.from)}>
        <TwoLineNoteEndCard cta={props.cta} />
      </Sequence>
    </ShortFrame>
  );
}

const TEXT = {
  textAlign: "center",
  fontFamily: POPPINS,
  fontWeight: 700,
  lineHeight: 1.08,
  letterSpacing: "-0.03em",
  whiteSpace: "pre-line",
} as const;

function Game(props: QueSigueProps) {
  const sec = useSeconds();
  const timeUp = sec(props.timeUpAt);

  return (
    <AbsoluteFill>
      <FaceCircle src={props.face} timeUp={timeUp} />

      <Sequence name="Pregunta" durationInFrames={timeUp}>
        <Title text={props.question} sub={props.timerLabel} pop={false} />
      </Sequence>
      <Sequence name="Respuesta" from={timeUp}>
        <Title text={props.reveal} sub={props.revealSub} pop />
      </Sequence>

      <Sequence name="Barra" durationInFrames={timeUp + 6}>
        <DrainBar frames={timeUp} />
      </Sequence>

      <Tiles
        sequence={props.sequence}
        answer={props.options[props.answer]}
        timeUp={timeUp}
      />
      <Options options={props.options} answer={props.answer} timeUp={timeUp} />
    </AbsoluteFill>
  );
}

/** Arya "thinking": a slow head tilt while the clock runs, a hop on time up. */
function FaceCircle({ src, timeUp }: { src: string; timeUp: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tilt = frame < timeUp ? Math.sin(frame / 14) * 5 : 0;
  const hop = spring({
    frame: frame - timeUp,
    fps,
    config: { damping: 9, stiffness: 180, mass: 0.6 },
  });
  const lift = frame >= timeUp ? Math.sin(hop * Math.PI) * -36 : 0;

  return (
    <div
      style={{
        position: "absolute",
        top: FACE.top + lift,
        ...centered(FACE.size),
        height: FACE.size,
        borderRadius: "50%",
        overflow: "hidden",
        border: `8px solid ${TEAL}`,
        boxShadow: "0 18px 44px rgba(25, 38, 38, 0.2)",
        rotate: `${tilt}deg`,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </div>
  );
}

function Title({
  text,
  sub,
  pop,
}: {
  text: string;
  sub: string;
  pop: boolean;
}) {
  const frame = useCurrentFrame();
  const enter = pop ? ramp(frame, 0, 8, Easing.out(Easing.back(1.8))) : 1;

  return (
    <div
      style={{
        position: "absolute",
        top: TITLE_TOP,
        ...centered(820),
        opacity: Math.min(1, enter),
        scale: String(interpolate(enter, [0, 1], [1.25, 1])),
      }}
    >
      <div style={{ ...TEXT, fontSize: 100, color: ARYA.colors.ink }}>
        {text}
      </div>
      <div
        style={{
          ...TEXT,
          marginTop: 10,
          fontSize: 44,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: pop ? TEAL : ARYA.colors.muted,
        }}
      >
        {sub}
      </div>
    </div>
  );
}

function DrainBar({ frames }: { frames: number }) {
  const frame = useCurrentFrame();
  const left = Math.max(0, 1 - frame / frames);
  const isLate = frame >= frames - 45;

  return (
    <div
      style={{
        position: "absolute",
        top: BAR.top,
        ...centered(BAR.width),
        height: BAR.height,
        borderRadius: 999,
        backgroundColor: "rgba(25, 38, 38, 0.1)",
        overflow: "hidden",
        opacity: 1 - ramp(frame, frames, frames + 6),
      }}
    >
      <div
        style={{
          width: BAR.width * left,
          height: "100%",
          borderRadius: 999,
          backgroundColor: isLate ? CORAL : TEAL,
        }}
      />
    </div>
  );
}

function Tiles({
  sequence,
  answer,
  timeUp,
}: {
  sequence: (string | null)[];
  answer: string;
  timeUp: number;
}) {
  const frame = useCurrentFrame();
  const rowWidth =
    sequence.length * TILES.width + (sequence.length - 1) * TILES.gap;
  const left = (1080 - rowWidth) / 2;

  return (
    <>
      {sequence.map((time, index) => {
        // Each tile bobs a little out of phase, so frame 0 already moves.
        const bob = Math.sin(frame / 12 - index * 0.9) * 6;

        return (
          <div
            key={index}
            style={{
              position: "absolute",
              top: TILES.top + bob,
              left: left + index * (TILES.width + TILES.gap),
              width: TILES.width,
              height: TILES.height,
            }}
          >
            {time === null ? (
              <MissingTile answer={answer} timeUp={timeUp} />
            ) : (
              <TimeTile time={time} />
            )}
          </div>
        );
      })}
    </>
  );
}

const TILE_BOX = {
  width: "100%",
  height: "100%",
  boxSizing: "border-box",
  borderRadius: 34,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 18,
} as const;

function TimeTile({ time }: { time: string }) {
  return (
    <div
      style={{
        ...TILE_BOX,
        backgroundColor: "#FFFFFF",
        boxShadow: "0 16px 40px rgba(25, 38, 38, 0.12)",
      }}
    >
      <Capsule width={72} rotate={-20} />
      <div style={{ ...TEXT, fontSize: 54, color: ARYA.colors.ink }}>{time}</div>
    </div>
  );
}

/** The "?" pulses until time up, then flips into the answer. */
function MissingTile({ answer, timeUp }: { answer: string; timeUp: number }) {
  const frame = useCurrentFrame();
  const flip = ramp(frame, timeUp, timeUp + 10, Easing.inOut(Easing.cubic));
  const isFlipped = flip >= 0.5;
  const squeeze = Math.abs(Math.cos(flip * Math.PI));
  const pulse = 1 + Math.sin(frame / 6) * 0.06;

  if (isFlipped) {
    return (
      <div
        style={{
          ...TILE_BOX,
          backgroundColor: TEAL,
          boxShadow: "0 18px 44px rgba(57, 172, 172, 0.45)",
          scale: `${squeeze} 1`,
        }}
      >
        <Capsule width={72} rotate={-20} />
        <div style={{ ...TEXT, fontSize: 54, color: "#FFFFFF" }}>{answer}</div>
      </div>
    );
  }

  return (
    <div
      style={{
        ...TILE_BOX,
        border: `6px dashed ${DEEP_CORAL}`,
        backgroundColor: "rgba(245, 190, 163, 0.18)",
        scale: `${squeeze} 1`,
      }}
    >
      <div
        style={{
          ...TEXT,
          fontSize: 110,
          color: DEEP_CORAL,
          scale: String(pulse),
        }}
      >
        ?
      </div>
    </div>
  );
}

function Options({
  options,
  answer,
  timeUp,
}: {
  options: string[];
  answer: number;
  timeUp: number;
}) {
  const frame = useCurrentFrame();
  const reveal = ramp(frame, timeUp, timeUp + 8);
  const correct = ramp(frame, timeUp, timeUp + 10, Easing.out(Easing.back(2)));
  const settle = interpolate(ramp(frame, 0, 10), [0, 1], [1.03, 1]);

  return (
    <>
      {options.map((option, index) => {
        const letter = String.fromCharCode(65 + index);
        const isAnswer = index === answer;
        const background = isAnswer
          ? interpolateColors(reveal, "#FFFFFF", GREEN)
          : "#FFFFFF";

        return (
          <div
            key={option}
            style={{
              position: "absolute",
              top: OPTIONS.top + index * (OPTIONS.height + OPTIONS.gap),
              ...centered(OPTIONS.width),
              height: OPTIONS.height,
              borderRadius: 999,
              display: "flex",
              alignItems: "center",
              gap: 36,
              padding: "0 22px",
              backgroundColor: background,
              boxShadow: "0 14px 36px rgba(25, 38, 38, 0.12)",
              opacity: isAnswer ? 1 : 1 - 0.6 * reveal,
              scale: String(isAnswer ? settle + 0.05 * correct : settle),
            }}
          >
            <div
              style={{
                flex: "none",
                width: 88,
                height: 88,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isAnswer && reveal > 0.5 ? "#FFFFFF" : TEAL,
                color: isAnswer && reveal > 0.5 ? GREEN : "#FFFFFF",
                fontFamily: POPPINS,
                fontWeight: 700,
                fontSize: 50,
              }}
            >
              {letter}
            </div>
            <div
              style={{
                ...TEXT,
                flex: 1,
                textAlign: "left",
                fontSize: 64,
                color: isAnswer && reveal > 0.5 ? "#FFFFFF" : ARYA.colors.ink,
              }}
            >
              {option}
            </div>
            {isAnswer && reveal > 0 ? (
              <div
                style={{
                  ...TEXT,
                  flex: "none",
                  paddingRight: 24,
                  fontSize: 64,
                  color: "#FFFFFF",
                  opacity: correct,
                }}
              >
                ✓
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

/** Linear blend of two #RRGGBB colors. */
function interpolateColors(t: number, from: string, to: string) {
  const channel = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map((i) =>
    Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * t),
  );

  return `rgb(${mixed.join(", ")})`;
}

function HeadlineBand({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        ...HEADLINE_BAND,
        ...centered(820),
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {children}
    </div>
  );
}

function AppBeat({ shot }: { shot: AppShot }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const enter = ramp(frame, 0, 6);
  const { crop, ring } = shot.still;
  const scale = APP_CARD.width / crop.width;

  return (
    <AbsoluteFill style={{ backgroundColor: TEAL }}>
      <HeadlineBand>
        <div
          style={{
            ...TEXT,
            fontSize: 84,
            color: ARYA.colors.ink,
            opacity: enter,
            translate: `0px ${(1 - enter) * 30}px`,
          }}
        >
          {shot.line}
        </div>
      </HeadlineBand>
      <div
        style={{
          position: "absolute",
          top: APP_CARD.top,
          ...centered(APP_CARD.width),
          height: crop.height * scale,
          borderRadius: 40,
          overflow: "hidden",
          backgroundColor: "#F4F6F5",
          boxShadow: "0 30px 70px rgba(10, 40, 40, 0.4)",
          opacity: enter,
          scale: String(interpolate(enter, [0, 1], [0.94, 1])),
        }}
      >
        <Img
          src={staticFile(shot.still.src)}
          style={{
            position: "absolute",
            left: -crop.left * scale,
            top: -crop.top * scale,
            width: SOURCE_WIDTH * scale,
            maxWidth: "none",
          }}
        />
        <Ring at={sec(shot.ringAt)} rect={ring} crop={crop} scale={scale} />
      </div>
    </AbsoluteFill>
  );
}

function Ring({
  at,
  rect,
  crop,
  scale,
}: {
  at: number;
  rect: Rect;
  crop: Rect;
  scale: number;
}) {
  const frame = useCurrentFrame();
  const ring = ramp(frame, at, at + 9, Easing.out(Easing.back(1.8)));

  return (
    <div
      style={{
        position: "absolute",
        left: (rect.left - crop.left) * scale,
        top: (rect.top - crop.top) * scale,
        width: rect.width * scale,
        height: rect.height * scale,
        borderRadius: 30,
        border: `9px solid ${CORAL}`,
        boxSizing: "border-box",
        opacity: frame >= at ? 1 : 0,
        scale: String(interpolate(ring, [0, 1], [1.12, 1])),
      }}
    />
  );
}

function AppNote({ text }: { text: string }) {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        position: "absolute",
        top: 1330,
        ...centered(800),
        ...TEXT,
        fontSize: 38,
        fontWeight: 600,
        letterSpacing: "-0.01em",
        lineHeight: 1.2,
        color: "#FFFFFF",
        opacity: ramp(frame, 6, 14),
      }}
    >
      {text}
    </div>
  );
}

function Reaction({
  photo,
  question,
  bubble,
  bubbleAt,
  sub,
}: QueSigueProps["react"]) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = ramp(frame, 0, 6);
  const pop = spring({
    frame,
    fps,
    config: { damping: 11, stiffness: 150, mass: 0.7 },
  });
  const bubblePop = ramp(
    frame,
    bubbleAt,
    bubbleAt + 8,
    Easing.out(Easing.back(2)),
  );
  const drift = interpolate(frame, [0, 90], [1, 1.04], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: ARYA.colors.background }}>
      <div
        style={{
          position: "absolute",
          top: 250,
          ...centered(820),
          ...TEXT,
          fontSize: 100,
          color: ARYA.colors.ink,
          opacity: enter,
          translate: `0px ${(1 - enter) * 30}px`,
        }}
      >
        {question}
      </div>
      <div
        style={{
          position: "absolute",
          top: 470,
          ...centered(680),
          height: 680,
          borderRadius: 56,
          overflow: "hidden",
          border: "10px solid #FFFFFF",
          boxShadow: "0 30px 70px rgba(25, 38, 38, 0.25)",
          scale: String(interpolate(pop, [0, 1], [0.85, 1])),
          rotate: `${interpolate(pop, [0, 1], [-6, -2])}deg`,
        }}
      >
        <Img
          src={staticFile(photo)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            scale: String(drift),
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          top: 1100,
          ...centered(820),
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
          padding: "22px 38px",
          borderRadius: 44,
          backgroundColor: TEAL,
          ...TEXT,
          fontSize: 56,
          color: "#FFFFFF",
          boxShadow: "0 18px 40px rgba(25, 38, 38, 0.25)",
          opacity: frame >= bubbleAt ? 1 : 0,
          scale: String(interpolate(bubblePop, [0, 1], [0.6, 1])),
          }}
        >
          {bubble}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 1290,
          ...centered(820),
          ...TEXT,
          fontSize: 56,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: ARYA.colors.muted,
          opacity: ramp(frame, 4, 12),
        }}
      >
        {sub}
      </div>
    </AbsoluteFill>
  );
}
