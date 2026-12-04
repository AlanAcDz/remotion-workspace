import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PosDemoProps, Sfx } from "../template/schema";
import { ARYA, centered, POPPINS, ramp, ShortFrame, useSeconds } from "./shared";
import { ClosingCard, type VerdadOMitoProps } from "./verdad-o-mito";

/** Seconds the "¿Arya tiene razón?" bar takes to run out before the result stamps. */
export const BAR_SECONDS = 2;

const GREEN = { fill: "#1F9E80", text: "#16806A" };
const RED = { fill: "#E0533F", text: "#C8402E" };

const VOTES = {
  verdad: { label: "¡VERDAD!", ...GREEN },
  mito: { label: "¡MITO!", ...RED },
} as const;

const RESULTS = {
  correcto: { label: "CORRECTO ✅", ...GREEN },
  fallo: { label: "FALLÓ ❌", ...RED },
} as const;

type Vote = keyof typeof VOTES;
type Corner = "bottom-right" | "top-right";

const PHOTO = { top: 440, height: 720, width: 860 };
const STATEMENT_TOP = 262;
const BAR = { labelTop: 1188, trackTop: 1262, width: 640, height: 26 };
const STAMP_CENTER = 1240;
const REMATE_TOP = 1340;
const SLIDE_FRAMES = 8;

export interface RazonCard {
  statement: string;
  /** Arya's answer, shown in her speech bubble. */
  vote: Vote;
  /** The real answer; the stamp says whether Arya matched it. */
  truth: Vote;
  remate: string;
  photo: string;
  /** CSS object-position of the photo inside its frame. */
  focus: string;
  /** Speech bubble position inside the photo frame and the corner its tail leaves from. */
  bubble: { left: number; top: number; tail: Corner };
  /** Second the card is fully on screen. */
  from: number;
  /** Second the bar starts; negative when it is already running on frame 0. */
  barFrom: number;
  /** Second the card leaves. */
  to: number;
}

export type AryaTieneRazonProps = {
  cards: RazonCard[];
  closing: VerdadOMitoProps["closing"];
  cta: PosDemoProps["cta"];
  music: PosDemoProps["music"];
  sfx: Sfx[];
  end: number;
};

function resultOf(card: RazonCard) {
  return RESULTS[card.vote === card.truth ? "correcto" : "fallo"];
}

/** "¿Arya tiene razón?": Arya votes on each statement and the viewer has two seconds to judge her. */
export function AryaTieneRazon(props: AryaTieneRazonProps) {
  const lastIndex = props.cards.length - 1;

  return (
    <ShortFrame background={ARYA.colors.background} music={props.music} sfx={props.sfx}>
      <Progress cards={props.cards} />
      {props.cards.map((card, index) => (
        <Card key={card.statement} card={card} isLast={index === lastIndex} />
      ))}
      <ClosingCard closing={props.closing} cta={props.cta} />
    </ShortFrame>
  );
}

function Progress({ cards }: { cards: RazonCard[] }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();

  return (
    <div
      style={{
        position: "absolute",
        top: 228,
        left: 0,
        width: 1080,
        display: "flex",
        justifyContent: "center",
        gap: 14,
      }}
    >
      {cards.map((card) => {
        const isDone = frame >= sec(card.barFrom + BAR_SECONDS);
        const isCurrent =
          frame >= sec(card.from) - SLIDE_FRAMES / 2 && frame < sec(card.to) - SLIDE_FRAMES / 2;
        const color = isDone ? resultOf(card).fill : isCurrent ? ARYA.colors.ink : "#E3DACB";

        return (
          <div
            key={card.statement}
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

function Card({ card, isLast }: { card: RazonCard; isLast: boolean }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const half = SLIDE_FRAMES / 2;
  const enterAt = sec(card.from);
  const exitAt = sec(card.to);
  const stampAt = sec(card.barFrom + BAR_SECONDS);

  if (frame < enterAt - half || (!isLast && frame > exitAt + half)) {
    return null;
  }

  const enter = enterAt === 0 ? 1 : ramp(frame, enterAt - half, enterAt + half);
  // Same curve in and out keeps the two cards exactly one screen apart.
  const exit = isLast ? 0 : ramp(frame, exitAt - half, exitAt + half);
  const sinceStamp = frame - stampAt;
  const isMiss = card.vote !== card.truth;
  const shake =
    isMiss && sinceStamp >= 3 && sinceStamp < 12
      ? Math.sin(sinceStamp * 2.4) * 16 * (1 - (sinceStamp - 3) / 9)
      : 0;
  const slideX = (1 - enter) * 1080 - exit * 1080 + shake;

  return (
    <AbsoluteFill style={{ translate: `${slideX}px 0px` }}>
      <div
        style={{
          position: "absolute",
          top: STATEMENT_TOP,
          ...centered(800),
          textAlign: "center",
          fontFamily: POPPINS,
          fontSize: 62,
          fontWeight: 700,
          lineHeight: 1.12,
          letterSpacing: "-0.025em",
          color: ARYA.colors.ink,
          whiteSpace: "pre-line",
        }}
      >
        “{card.statement}”
      </div>
      <Photo card={card} stampAt={stampAt} />
      <TimerBar card={card} stampAt={stampAt} />
      <ResultStamp card={card} at={stampAt} />
      <Remate card={card} at={stampAt + 3} />
    </AbsoluteFill>
  );
}

function Photo({ card, stampAt }: { card: RazonCard; stampAt: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const result = resultOf(card);
  const pushIn = interpolate(frame, [sec(card.from) - 8, sec(card.to)], [1, 1.07], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tint = interpolate(frame - stampAt, [0, 3, 14], [0, 0.22, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // A happy hop when she gets it right; the card shakes when she misses.
  const hop =
    card.vote === card.truth
      ? interpolate(frame - stampAt, [2, 6, 12], [1, 1.035, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  return (
    <div
      style={{
        position: "absolute",
        top: PHOTO.top,
        ...centered(PHOTO.width),
        height: PHOTO.height,
        borderRadius: 44,
        overflow: "hidden",
        boxShadow: "0 24px 56px rgba(25, 38, 38, 0.18)",
        backgroundColor: ARYA.colors.ink,
        scale: String(hop),
      }}
    >
      <Img
        src={staticFile(card.photo)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: card.focus,
          scale: String(pushIn),
        }}
      />
      <AbsoluteFill style={{ backgroundColor: result.fill, opacity: tint }} />
      <SpeechBubble card={card} />
    </div>
  );
}

function SpeechBubble({ card }: { card: RazonCard }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const vote = VOTES[card.vote];
  const at = sec(card.from) + 4;
  const pop = card.from === 0 ? 1 : ramp(frame, at, at + 8, Easing.out(Easing.back(2.4)));
  const wobble = Math.sin(frame / 7) * 2.5;
  const isTop = card.bubble.tail === "top-right";
  const tailEdge = isTop ? { top: -19 } : { bottom: -19 };
  const tailBorder = isTop
    ? { borderLeft: `7px solid ${vote.fill}`, borderTop: `7px solid ${vote.fill}` }
    : { borderRight: `7px solid ${vote.fill}`, borderBottom: `7px solid ${vote.fill}` };

  return (
    <div
      style={{
        position: "absolute",
        left: card.bubble.left,
        top: card.bubble.top,
        padding: "8px 34px 12px",
        borderRadius: 40,
        border: `7px solid ${vote.fill}`,
        backgroundColor: "#FFFFFF",
        color: vote.fill,
        fontFamily: POPPINS,
        fontSize: 66,
        fontWeight: 700,
        lineHeight: 1.1,
        letterSpacing: "0.01em",
        boxShadow: "0 14px 30px rgba(25, 38, 38, 0.25)",
        scale: String(pop),
        rotate: `${wobble - 3}deg`,
        transformOrigin: isTop ? "85% 0%" : "85% 100%",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: 58,
          width: 34,
          height: 34,
          backgroundColor: "#FFFFFF",
          rotate: "45deg",
          ...tailEdge,
          ...tailBorder,
        }}
      />
      <span style={{ position: "relative" }}>{vote.label}</span>
    </div>
  );
}

function TimerBar({ card, stampAt }: { card: RazonCard; stampAt: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const barStart = sec(card.barFrom);
  const total = stampAt - barStart;
  const remaining = Math.min(total, Math.max(0, stampAt - frame));
  const sinceTick = (frame - barStart) % sec(1);
  const pulse =
    frame >= barStart && frame < stampAt
      ? interpolate(sinceTick, [0, 3, 8], [1.05, 1.05, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const fade = 1 - ramp(frame, stampAt, stampAt + 3);

  if (fade <= 0) {
    return null;
  }

  return (
    <div style={{ opacity: fade }}>
      <div
        style={{
          position: "absolute",
          top: BAR.labelTop,
          ...centered(800),
          textAlign: "center",
          fontFamily: POPPINS,
          fontSize: 50,
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: "-0.02em",
          color: ARYA.colors.ink,
          scale: String(pulse),
        }}
      >
        ¿Arya tiene razón?
      </div>
      <div
        style={{
          position: "absolute",
          top: BAR.trackTop,
          ...centered(BAR.width),
          height: BAR.height,
          borderRadius: BAR.height / 2,
          backgroundColor: "#EFE7DA",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${(remaining / total) * 100}%`,
            height: "100%",
            borderRadius: BAR.height / 2,
            backgroundColor: ARYA.colors.accent,
          }}
        />
      </div>
    </div>
  );
}

function ResultStamp({ card, at }: { card: RazonCard; at: number }) {
  const frame = useCurrentFrame();

  if (frame < at) {
    return null;
  }

  const result = resultOf(card);
  const slam = ramp(frame, at, at + 5, Easing.in(Easing.quad));
  const settle = interpolate(frame, [at + 5, at + 8, at + 12], [1, 1.05, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = interpolate(slam, [0, 1], [2.4, 1]) * settle;

  return (
    <div
      style={{
        position: "absolute",
        top: STAMP_CENTER - 80,
        left: 0,
        width: 1080,
        height: 160,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          padding: "4px 36px 10px",
          borderRadius: 28,
          border: `12px solid ${result.fill}`,
          backgroundColor: "rgba(255, 248, 239, 0.96)",
          color: result.fill,
          fontFamily: POPPINS,
          fontSize: 88,
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: "0.02em",
          whiteSpace: "nowrap",
          rotate: "-6deg",
          scale: String(scale),
          opacity: ramp(frame, at, at + 2),
          boxShadow: "0 18px 40px rgba(25, 38, 38, 0.24)",
        }}
      >
        {result.label}
      </div>
    </div>
  );
}

function Remate({ card, at }: { card: RazonCard; at: number }) {
  const frame = useCurrentFrame();
  const rise = ramp(frame, at, at + 8);

  return (
    <div
      style={{
        position: "absolute",
        top: REMATE_TOP,
        ...centered(800),
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 60,
        fontWeight: 700,
        lineHeight: 1.12,
        letterSpacing: "-0.02em",
        color: resultOf(card).text,
        opacity: rise,
        translate: `0px ${(1 - rise) * 30}px`,
      }}
    >
      {card.remate}
    </div>
  );
}
