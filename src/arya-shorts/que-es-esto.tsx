import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PosDemoProps, Sfx } from "../template/schema";
import { LETTERS } from "./que-acaba-de-pasar";
import { ARYA, POPPINS, ramp, ShortFrame, useSeconds } from "./shared";
import { ClosingCard, type VerdadOMitoProps } from "./verdad-o-mito";

/** Seconds the timer bar runs over the close-up. */
export const GUESS_SECONDS = 3;
/** Seconds the camera takes to pull back from the close-up to the whole photo. */
export const PULL_BACK_SECONDS = 1.1;
/** Seconds into the pull-back the answer stamps: once the photo reads, before it settles. */
export const STAMP_DELAY_SECONDS = 0.85;

type Letter = (typeof LETTERS)[number];

const CORAL = "#E0533F";
const TRACK = "#EFE7DA";
/** Left-weighted column: keeps every line clear of TikTok's right rail. */
const COLUMN = { left: 112, width: 816 } as const;
const PHOTO = { top: 352, height: 640 } as const;
const BAR = { top: PHOTO.top + PHOTO.height + 22, height: 22 };
const OPTION = { top: BAR.top + BAR.height + 32, height: 100, gap: 16 };
const PUNCHLINE_TOP = OPTION.top + 3 * OPTION.height + 2 * OPTION.gap + 24;
const SLIDE_FRAMES = 8;
/** The close-up creeps this much tighter while the bar runs, so frame 0 already moves. */
const GUESS_PUSH = 0.95;
/** Slow start, long soft landing: a camera pull-back, never a snap. */
const PULL_EASE = Easing.bezier(0.45, 0, 0.2, 1);

/** A window on the photo in source pixels; its height follows the panel's aspect ratio. */
export interface SourceRect {
  x: number;
  y: number;
  width: number;
}

export interface CloseUpRound {
  photo: string;
  /** Natural pixel size of the photo, so it is drawn at full resolution and only ever scaled down. */
  size: { width: number; height: number };
  /** The tricky crop the round opens on. */
  closeUp: SourceRect;
  /** The whole-photo framing the camera settles on. */
  full: SourceRect;
  options: [string, string, string];
  answer: Letter;
  punchline: string;
  /** Second the round is fully on screen. */
  from: number;
  /** Second the timer starts; negative when it is already running on frame 0. */
  timerFrom: number;
  /** Second the round leaves. */
  to: number;
}

export type QueEsEstoProps = {
  question: string;
  rounds: CloseUpRound[];
  closing: VerdadOMitoProps["closing"];
  cta: PosDemoProps["cta"];
  music: PosDemoProps["music"];
  sfx: Sfx[];
  end: number;
};

/** "¿Qué es esto?": an extreme close-up of Arya, three options and a 3 s bar, then a slow pull-back to the photo. */
export function QueEsEsto(props: QueEsEstoProps) {
  const lastIndex = props.rounds.length - 1;

  return (
    <ShortFrame background={ARYA.colors.background} music={props.music} sfx={props.sfx}>
      <Question text={props.question} />
      <Progress rounds={props.rounds} />
      {props.rounds.map((round, index) => (
        <Round key={round.photo} round={round} isLast={index === lastIndex} />
      ))}
      <ClosingCard closing={props.closing} cta={props.cta} />
    </ShortFrame>
  );
}

function Question({ text }: { text: string }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 226,
        ...COLUMN,
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 74,
        fontWeight: 700,
        letterSpacing: "-0.03em",
        lineHeight: 1.05,
        color: ARYA.colors.ink,
      }}
    >
      {text}
    </div>
  );
}

function Progress({ rounds }: { rounds: CloseUpRound[] }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();

  return (
    <div
      style={{
        position: "absolute",
        top: 318,
        ...COLUMN,
        display: "flex",
        justifyContent: "center",
        gap: 14,
      }}
    >
      {rounds.map((round) => {
        const isDone = frame >= sec(round.timerFrom + GUESS_SECONDS);
        const isCurrent =
          frame >= sec(round.from) - SLIDE_FRAMES / 2 && frame < sec(round.to) - SLIDE_FRAMES / 2;
        const color = isDone ? ARYA.colors.accent : isCurrent ? ARYA.colors.ink : "#E3DACB";

        return (
          <div
            key={round.photo}
            style={{
              width: isCurrent ? 46 : 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: color,
            }}
          />
        );
      })}
    </div>
  );
}

function Round({ round, isLast }: { round: CloseUpRound; isLast: boolean }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const half = SLIDE_FRAMES / 2;
  const enterAt = sec(round.from);
  const exitAt = sec(round.to);
  const timeUpAt = sec(round.timerFrom + GUESS_SECONDS);
  const stampAt = sec(round.timerFrom + GUESS_SECONDS + STAMP_DELAY_SECONDS);

  if (frame < enterAt - half || (!isLast && frame > exitAt + half)) {
    return null;
  }

  const enter = enterAt === 0 ? 1 : ramp(frame, enterAt - half, enterAt + half);
  // Same curve in and out keeps the two rounds exactly one screen apart.
  const exit = isLast ? 0 : ramp(frame, exitAt - half, exitAt + half);
  const slideX = (1 - enter) * 1080 - exit * 1080;

  return (
    <AbsoluteFill style={{ translate: `${slideX}px 0px` }}>
      <Photo round={round} timeUpAt={timeUpAt} stampAt={stampAt} />
      <TimerBar timerFrom={sec(round.timerFrom)} timeUpAt={timeUpAt} />
      {round.options.map((text, index) => (
        <Option
          key={LETTERS[index]}
          letter={LETTERS[index]}
          text={text}
          index={index}
          isAnswer={LETTERS[index] === round.answer}
          revealAt={stampAt}
        />
      ))}
      <Punchline text={round.punchline} at={stampAt + 3} />
    </AbsoluteFill>
  );
}

interface View {
  centerX: number;
  centerY: number;
  width: number;
}

function toView(rect: SourceRect): View {
  const height = (rect.width * PHOTO.height) / COLUMN.width;
  return { centerX: rect.x + rect.width / 2, centerY: rect.y + height / 2, width: rect.width };
}

/**
 * The window `progress` of the way from `from` to `to`. Width changes geometrically so the
 * zoom speed feels even, and both windows share one fixed point, so the close-up stays put
 * on screen while the rest of the photo opens up around it.
 */
function pullBack(from: View, to: View, progress: number): View {
  const ratio = to.width / from.width;

  if (Math.abs(ratio - 1) < 1e-6) {
    return to;
  }

  const fixedX = (to.centerX - from.centerX * ratio) / (1 - ratio);
  const fixedY = (to.centerY - from.centerY * ratio) / (1 - ratio);
  const scale = ratio ** progress;

  return {
    centerX: fixedX + (from.centerX - fixedX) * scale,
    centerY: fixedY + (from.centerY - fixedY) * scale,
    width: from.width * scale,
  };
}

function Photo({
  round,
  timeUpAt,
  stampAt,
}: {
  round: CloseUpRound;
  timeUpAt: number;
  stampAt: number;
}) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const closeUp = toView(round.closeUp);
  const push = interpolate(frame, [sec(round.timerFrom), timeUpAt], [1, GUESS_PUSH], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const guess = { ...closeUp, width: closeUp.width * push };
  const progress = ramp(frame, timeUpAt, timeUpAt + sec(PULL_BACK_SECONDS), PULL_EASE);
  const view = pullBack(guess, toView(round.full), progress);
  // Drawn at natural size and scaled down, so the close-up uses every source pixel.
  const scale = COLUMN.width / view.width;
  const left = view.centerX - view.width / 2;
  const top = view.centerY - (view.width * PHOTO.height) / COLUMN.width / 2;

  return (
    <div
      style={{
        position: "absolute",
        top: PHOTO.top,
        ...COLUMN,
        height: PHOTO.height,
        borderRadius: 44,
        overflow: "hidden",
        boxShadow: "0 24px 56px rgba(25, 38, 38, 0.18)",
        backgroundColor: ARYA.colors.ink,
      }}
    >
      <Img
        src={staticFile(round.photo)}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: round.size.width,
          height: round.size.height,
          maxWidth: "none",
          transformOrigin: "0 0",
          transform: `translate(${-left * scale}px, ${-top * scale}px) scale(${scale})`,
        }}
      />
      <Stamp letter={round.answer} at={stampAt} />
    </div>
  );
}

/** The answer letter lands in the photo's lower left corner, clear of the subject. */
function Stamp({ letter, at }: { letter: Letter; at: number }) {
  const frame = useCurrentFrame();

  if (frame < at) {
    return null;
  }

  const land = ramp(frame, at, at + 6, Easing.out(Easing.cubic));
  const size = 200;

  return (
    <div
      style={{
        position: "absolute",
        left: 28,
        bottom: 28,
        width: size,
        height: size,
        borderRadius: "50%",
        border: `14px solid ${ARYA.colors.accent}`,
        backgroundColor: "rgba(255, 248, 239, 0.94)",
        boxSizing: "border-box",
        color: ARYA.colors.accent,
        fontFamily: POPPINS,
        fontSize: 120,
        fontWeight: 700,
        lineHeight: `${size - 28}px`,
        textAlign: "center",
        rotate: `${interpolate(land, [0, 1], [-24, -10])}deg`,
        scale: String(interpolate(land, [0, 1], [1.5, 1])),
        opacity: ramp(frame, at, at + 3),
        boxShadow: "0 18px 40px rgba(25, 38, 38, 0.28)",
      }}
    >
      {letter}
    </div>
  );
}

function TimerBar({ timerFrom, timeUpAt }: { timerFrom: number; timeUpAt: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const remaining = interpolate(frame, [timerFrom, timeUpAt], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isLastSecond = frame >= timeUpAt - sec(1);

  return (
    <div
      style={{
        position: "absolute",
        top: BAR.top,
        ...COLUMN,
        height: BAR.height,
        borderRadius: BAR.height / 2,
        backgroundColor: TRACK,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${remaining * 100}%`,
          height: "100%",
          borderRadius: BAR.height / 2,
          backgroundColor: isLastSecond ? CORAL : ARYA.colors.accent,
        }}
      />
    </div>
  );
}

interface OptionProps {
  letter: Letter;
  text: string;
  index: number;
  isAnswer: boolean;
  revealAt: number;
}

function Option({ letter, text, index, isAnswer, revealAt }: OptionProps) {
  const frame = useCurrentFrame();
  const reveal = ramp(frame, revealAt, revealAt + 6);
  const isHighlighted = isAnswer && frame >= revealAt;
  const pop = isAnswer
    ? interpolate(frame - revealAt, [0, 4, 10], [1, 1.04, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  return (
    <div
      style={{
        position: "absolute",
        top: OPTION.top + index * (OPTION.height + OPTION.gap),
        ...COLUMN,
        height: OPTION.height,
        display: "flex",
        alignItems: "center",
        gap: 24,
        padding: "0 26px",
        boxSizing: "border-box",
        borderRadius: 30,
        backgroundColor: isHighlighted ? ARYA.colors.accent : "#FFFFFF",
        boxShadow: "0 10px 24px rgba(25, 38, 38, 0.1)",
        opacity: isAnswer ? 1 : interpolate(reveal, [0, 1], [1, 0.35]),
        scale: String(pop),
        fontFamily: POPPINS,
        fontWeight: 700,
        color: isHighlighted ? "#FFFFFF" : ARYA.colors.ink,
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          flexShrink: 0,
          borderRadius: "50%",
          backgroundColor: isHighlighted ? "#FFFFFF" : ARYA.colors.ink,
          color: isHighlighted ? ARYA.colors.accent : "#FFFFFF",
          fontSize: 38,
          lineHeight: "64px",
          textAlign: "center",
        }}
      >
        {letter}
      </div>
      <div style={{ flex: 1, fontSize: 50, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
        {text}
      </div>
      {isHighlighted ? <div style={{ fontSize: 52 }}>✓</div> : null}
    </div>
  );
}

function Punchline({ text, at }: { text: string; at: number }) {
  const frame = useCurrentFrame();
  const rise = ramp(frame, at, at + 8);

  return (
    <div
      style={{
        position: "absolute",
        top: PUNCHLINE_TOP,
        ...COLUMN,
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 58,
        fontWeight: 700,
        lineHeight: 1.1,
        letterSpacing: "-0.02em",
        color: ARYA.colors.accent,
        opacity: rise,
        translate: `0px ${(1 - rise) * 30}px`,
      }}
    >
      {text}
    </div>
  );
}
