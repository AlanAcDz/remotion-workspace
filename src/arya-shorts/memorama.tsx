import type { ReactNode } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PosDemoProps, Sfx } from "../template/schema";
import {
  ARYA,
  Capsule,
  PawPrint,
  POPPINS,
  ramp,
  ShortFrame,
  TEAL,
  useSeconds,
} from "./shared";
import { ClosingCard, type VerdadOMitoProps } from "./verdad-o-mito";

/**
 * "Memorama": six face-up cards holding three pairs of real Arya photos, a
 * three second bar, a 3D flip face-down, then rounds of "where is its pair?"
 * with A/B/C on face-down cards. Ends on a bonus card that hides a drawn
 * capsule and Arya refusing it, the comment question and the CTA.
 */
export const MEMORAMA_LETTERS = ["A", "B", "C"] as const;

type Letter = (typeof MEMORAMA_LETTERS)[number];

const RED = "#E0533F";
const TRACK = "#EFE7DA";
/** Left-weighted column: keeps every line clear of TikTok's right rail. */
const COLUMN = { left: 112, width: 816 } as const;
const HEADLINE = { top: 226, height: 170 } as const;
const CARD = { width: 396, height: 300, gapX: 24, gapY: 22 } as const;
const GRID_TOP = 414;
const BAR = { top: GRID_TOP + 3 * CARD.height + 2 * CARD.gapY + 24, height: 24 };
const BONUS = { top: 560, height: 520, pillWidth: 360, photoWidth: 432 } as const;
const FLIP_FRAMES = 10;
const COVER_STAGGER = 0.06;
const FLIP_EASE = Easing.inOut(Easing.cubic);

export interface MemoramaPhoto {
  src: string;
  /** CSS object-position of the photo inside its card. */
  focus: string;
}

export interface MemoramaRound {
  /** Slot flipped face-up as the clue. */
  probe: number;
  /** Slots labelled A, B and C, in that order. */
  options: [number, number, number];
  probeAt: number;
  timerFrom: number;
  timerSeconds: number;
  /** Slots flipped face-up after the answer to finish the board. */
  rest?: number[];
  restAt?: number;
}

interface Headline {
  text: string;
  from: number;
  to: number;
  tone?: "ink" | "accent";
}

/** A type alias, not an interface: Remotion needs it assignable to Record<string, unknown>. */
export type MemoramaProps = {
  photos: MemoramaPhoto[];
  /** Photo index of each slot, row by row: 0 1 / 2 3 / 4 5. */
  layout: number[];
  memorize: { timerFrom: number; timerSeconds: number };
  rounds: MemoramaRound[];
  headlines: Headline[];
  bonus: { at: number; flipAt: number; photoAt: number; photo: MemoramaPhoto };
  closing: VerdadOMitoProps["closing"];
  cta: PosDemoProps["cta"];
  music: PosDemoProps["music"];
  duckAt: number;
  sfx: Sfx[];
  end: number;
};

type MemoramaTimeline = Pick<MemoramaProps, "layout" | "memorize" | "rounds">;

/** Second the memorize bar runs out and the cards start flipping face-down. */
function coverAt(timeline: MemoramaTimeline) {
  return timeline.memorize.timerFrom + timeline.memorize.timerSeconds;
}

export function revealAt(round: MemoramaRound) {
  return round.timerFrom + round.timerSeconds;
}

/** The letter whose card matches the probe, derived so the answer is always right. */
export function answerOf(layout: number[], round: MemoramaRound): Letter {
  const index = round.options.findIndex(
    (slot) => layout[slot] === layout[round.probe],
  );

  if (index < 0) {
    throw new Error(`Round with probe ${round.probe} has no matching option`);
  }

  return MEMORAMA_LETTERS[index];
}

function answerSlot(layout: number[], round: MemoramaRound) {
  return round.options[MEMORAMA_LETTERS.indexOf(answerOf(layout, round))];
}

/** Every second a card starts to turn over, per slot. */
export function flipTimes(timeline: MemoramaTimeline): number[][] {
  const cover = coverAt(timeline);

  return timeline.layout.map((_, slot) => {
    const times = [cover + slot * COVER_STAGGER];

    for (const round of timeline.rounds) {
      if (round.probe === slot) {
        times.push(round.probeAt);
      }
      if (answerSlot(timeline.layout, round) === slot) {
        times.push(revealAt(round));
      }
      if (round.restAt !== undefined && round.rest?.includes(slot)) {
        times.push(round.restAt);
      }
    }

    return times.sort((a, b) => a - b);
  });
}

export function Memorama(props: MemoramaProps) {
  const sec = useSeconds();
  const flips = flipTimes(props);

  return (
    <ShortFrame
      background={ARYA.colors.background}
      music={props.music}
      duckAt={props.duckAt}
      sfx={props.sfx}
    >
      <Sequence name="Cartas" durationInFrames={sec(props.closing.at)}>
        <Grid {...props} flips={flips} />
      </Sequence>

      <TimerBar from={props.memorize.timerFrom} seconds={props.memorize.timerSeconds} />
      {props.rounds.map((round) => (
        <TimerBar key={round.probe} from={round.timerFrom} seconds={round.timerSeconds} />
      ))}

      {props.headlines.map((line) => (
        <Sequence
          key={line.text}
          name={line.text}
          from={Math.max(0, sec(line.from))}
          durationInFrames={sec(line.to) - Math.max(0, sec(line.from))}
        >
          <HeadlineText line={line} isOnFrameZero={line.from <= 0} />
        </Sequence>
      ))}

      <Sequence
        name="Carta extra"
        from={sec(props.bonus.at)}
        durationInFrames={sec(props.closing.at - props.bonus.at)}
      >
        <Bonus bonus={props.bonus} />
      </Sequence>

      <ClosingCard closing={props.closing} cta={props.cta} />
    </ShortFrame>
  );
}

function Grid(props: MemoramaProps & { flips: number[][] }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const dim = 1 - 0.82 * ramp(frame, sec(props.bonus.at), sec(props.bonus.at) + 8);
  const round = currentRound(props.rounds, props.bonus.at, frame / 30);

  return (
    <AbsoluteFill style={{ opacity: dim }}>
      {props.layout.map((photoIndex, slot) => {
        const optionIndex = round ? round.options.indexOf(slot) : -1;
        const matchedAt = matchTime(props, slot);

        return (
          <FlipCard
            key={slot}
            slot={slot}
            photo={props.photos[photoIndex]}
            flips={props.flips[slot].map(sec)}
            label={optionIndex >= 0 ? MEMORAMA_LETTERS[optionIndex] : undefined}
            labelDimAt={
              round && optionIndex >= 0 && answerSlot(props.layout, round) !== slot
                ? sec(revealAt(round))
                : undefined
            }
            matchedAt={matchedAt === undefined ? undefined : sec(matchedAt)}
          />
        );
      })}
    </AbsoluteFill>
  );
}

/** The round whose labels are on screen: from its clue until the next one starts. */
function currentRound(rounds: MemoramaRound[], bonusAt: number, seconds: number) {
  return rounds.find((round, index) => {
    const until = rounds[index + 1]?.probeAt ?? bonusAt;
    return seconds >= round.probeAt && seconds < until;
  });
}

/** Second a slot's pair is found, when it is one of a round's matched pair. */
function matchTime(props: MemoramaProps, slot: number) {
  const round = props.rounds.find(
    (candidate) =>
      candidate.probe === slot || answerSlot(props.layout, candidate) === slot,
  );

  return round ? revealAt(round) : undefined;
}

interface FlipCardProps {
  slot: number;
  photo: MemoramaPhoto;
  /** Frames each flip starts on. */
  flips: number[];
  label?: Letter;
  /** Frame a wrong option's letter fades back. */
  labelDimAt?: number;
  matchedAt?: number;
}

function FlipCard({ slot, photo, flips, label, labelDimAt, matchedAt }: FlipCardProps) {
  const frame = useCurrentFrame();
  const progress = flips.map((at) => ramp(frame, at, at + FLIP_FRAMES, FLIP_EASE));
  const rotation = 180 * progress.reduce((sum, value) => sum + value, 0);
  const lift = Math.max(...progress.map((value) => Math.sin(value * Math.PI)), 0);
  const isFaceUp = Math.cos((rotation * Math.PI) / 180) > 0;
  const bob = isFaceUp && frame < (flips[0] ?? 0) ? Math.sin((frame + slot * 11) / 9) * 3 : 0;
  const isMatched = matchedAt !== undefined && frame >= matchedAt;
  const match = matchedAt === undefined ? 0 : ramp(frame, matchedAt, matchedAt + 8);
  const pulse =
    matchedAt === undefined
      ? 1
      : interpolate(frame - matchedAt, [0, 5, 12], [1, 1.06, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  return (
    <div
      style={{
        position: "absolute",
        left: COLUMN.left + (slot % 2) * (CARD.width + CARD.gapX),
        top: GRID_TOP + Math.floor(slot / 2) * (CARD.height + CARD.gapY) + bob,
        width: CARD.width,
        height: CARD.height,
        perspective: 1600,
        zIndex: lift > 0 ? 2 : 1,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `rotateY(${rotation}deg) scale(${(1 + 0.08 * lift) * pulse})`,
        }}
      >
        {isFaceUp ? (
          <CardFront photo={photo} matched={isMatched ? match : 0} lift={lift} />
        ) : (
          <div style={{ position: "absolute", inset: 0, transform: "rotateY(180deg)" }}>
            <CardBack label={label} labelDimAt={labelDimAt} lift={lift} />
          </div>
        )}
      </div>
    </div>
  );
}

function shadow(lift: number) {
  return `0 ${16 + 26 * lift}px ${34 + 30 * lift}px rgba(25, 38, 38, ${0.16 + 0.1 * lift})`;
}

function CardFront({
  photo,
  matched,
  lift,
}: {
  photo: MemoramaPhoto;
  matched: number;
  lift: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 34,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
        border: `${8 + 4 * matched}px solid ${matched > 0 ? TEAL : "#FFFFFF"}`,
        boxSizing: "border-box",
        boxShadow: shadow(lift),
      }}
    >
      <Img
        src={staticFile(photo.src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: photo.focus,
          borderRadius: 24,
          display: "block",
        }}
      />
      {matched > 0 ? <MatchBadge enter={matched} /> : null}
    </div>
  );
}

function MatchBadge({ enter }: { enter: number }) {
  return (
    <div
      style={{
        position: "absolute",
        right: 14,
        top: 14,
        width: 78,
        height: 78,
        borderRadius: "50%",
        backgroundColor: TEAL,
        border: "5px solid #FFFFFF",
        boxSizing: "border-box",
        color: "#FFFFFF",
        fontFamily: POPPINS,
        fontSize: 42,
        fontWeight: 700,
        lineHeight: "68px",
        textAlign: "center",
        scale: String(interpolate(enter, [0, 1], [1.8, 1])),
        opacity: enter,
      }}
    >
      ✓
    </div>
  );
}

function CardBack({
  label,
  labelDimAt,
  lift,
}: {
  label?: Letter;
  labelDimAt?: number;
  lift: number;
}) {
  const frame = useCurrentFrame();
  const labelOpacity =
    labelDimAt === undefined ? 1 : interpolate(ramp(frame, labelDimAt, labelDimAt + 6), [0, 1], [1, 0.35]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 34,
        backgroundColor: TEAL,
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.09) 0 18px, transparent 18px 36px)",
        border: "8px solid #FFFFFF",
        boxSizing: "border-box",
        boxShadow: shadow(lift),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {label ? (
        <div
          style={{
            width: 150,
            height: 150,
            borderRadius: "50%",
            backgroundColor: "#FFFFFF",
            color: ARYA.colors.ink,
            fontFamily: POPPINS,
            fontSize: 96,
            fontWeight: 700,
            lineHeight: "150px",
            textAlign: "center",
            boxShadow: "0 10px 24px rgba(25, 38, 38, 0.2)",
            opacity: labelOpacity,
          }}
        >
          {label}
        </div>
      ) : (
        <PawPrint size={110} color="rgba(255, 255, 255, 0.85)" />
      )}
    </div>
  );
}

/** Drains from full to empty between `from` and `from + seconds`; may start before frame 0. */
function TimerBar({ from, seconds }: { from: number; seconds: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const start = sec(from);
  const end = sec(from + seconds);

  if (frame < Math.max(0, start) || frame >= end) {
    return null;
  }

  const remaining = interpolate(frame, [start, end], [1, 0]);
  const isLastSecond = frame >= end - sec(1);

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
          backgroundColor: isLastSecond ? RED : ARYA.colors.accent,
        }}
      />
    </div>
  );
}

function HeadlineText({ line, isOnFrameZero }: { line: Headline; isOnFrameZero: boolean }) {
  const frame = useCurrentFrame();
  const enter = isOnFrameZero ? 1 : ramp(frame, 0, 8);

  return (
    <div
      style={{
        position: "absolute",
        ...HEADLINE,
        ...COLUMN,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 72,
        fontWeight: 700,
        lineHeight: 1.08,
        letterSpacing: "-0.03em",
        whiteSpace: "pre-line",
        color: line.tone === "accent" ? ARYA.colors.accent : ARYA.colors.ink,
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [1.2, 1])),
      }}
    >
      {line.text}
    </div>
  );
}

function Bonus({ bonus }: { bonus: MemoramaProps["bonus"] }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const flipAt = sec(bonus.flipAt - bonus.at);
  const photoAt = sec(bonus.photoAt - bonus.at);
  const drop = ramp(frame, 0, 10, Easing.out(Easing.back(1.4)));
  const flip = ramp(frame, flipAt, flipAt + FLIP_FRAMES, FLIP_EASE);
  const lift = Math.sin(flip * Math.PI);
  const rotation = 180 + 180 * flip;
  const isFaceUp = Math.cos((rotation * Math.PI) / 180) > 0;
  const aside = ramp(frame, photoAt, photoAt + 10);
  const pillLeft = interpolate(
    aside,
    [0, 1],
    [(1080 - BONUS.pillWidth) / 2, COLUMN.left],
  );

  return (
    <>
      <div
        style={{
          position: "absolute",
          top: BONUS.top + (1 - drop) * 500,
          left: pillLeft,
          width: BONUS.pillWidth,
          height: BONUS.height,
          perspective: 1600,
          opacity: ramp(frame, 0, 4),
          rotate: `${interpolate(aside, [0, 1], [0, -4])}deg`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `rotateY(${rotation}deg) scale(${1 + 0.08 * lift})`,
          }}
        >
          {isFaceUp ? (
            <PillFace lift={lift} />
          ) : (
            <div style={{ position: "absolute", inset: 0, transform: "rotateY(180deg)" }}>
              <CardBack lift={lift} />
            </div>
          )}
        </div>
      </div>
      {frame >= photoAt ? <RefusalPhoto photo={bonus.photo} enterAt={photoAt} /> : null}
    </>
  );
}

function PillFace({ lift }: { lift: number }) {
  const frame = useCurrentFrame();
  const wobble = Math.sin(frame / 5) * 8;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 34,
        backgroundColor: "#FFF8EF",
        border: "8px solid #FFFFFF",
        boxSizing: "border-box",
        boxShadow: shadow(lift),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ rotate: `${wobble}deg` }}>
        <Capsule width={250} rotate={-28} />
      </div>
    </div>
  );
}

/** Arya hiding under the chair slides in and shakes "no". */
function RefusalPhoto({ photo, enterAt }: { photo: MemoramaPhoto; enterAt: number }) {
  const frame = useCurrentFrame();
  const enter = ramp(frame, enterAt, enterAt + 10, Easing.out(Easing.back(1.3)));
  const shakeFrame = frame - enterAt - 10;
  const shake =
    shakeFrame > 0 && shakeFrame < 18 ? Math.sin(shakeFrame / 1.4) * 5 * (1 - shakeFrame / 18) : 0;

  return (
    <BonusCardFrame
      left={COLUMN.left + BONUS.pillWidth + 24}
      width={BONUS.photoWidth}
      translateX={(1 - enter) * 700}
      rotate={4 + shake}
    >
      <Img
        src={staticFile(photo.src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: photo.focus,
          borderRadius: 24,
          display: "block",
        }}
      />
    </BonusCardFrame>
  );
}

function BonusCardFrame({
  left,
  width,
  translateX,
  rotate,
  children,
}: {
  left: number;
  width: number;
  translateX: number;
  rotate: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        top: BONUS.top,
        left,
        width,
        height: BONUS.height,
        borderRadius: 34,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
        border: "8px solid #FFFFFF",
        boxSizing: "border-box",
        boxShadow: shadow(0.4),
        translate: `${translateX}px 0px`,
        rotate: `${rotate}deg`,
      }}
    >
      {children}
    </div>
  );
}
