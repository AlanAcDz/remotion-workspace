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
import { TwoLineNoteEndCard } from "./cual-falta";
import {
  ARYA,
  Capsule,
  CORAL,
  POPPINS,
  ramp,
  ShortFrame,
  TEAL,
  useSeconds,
} from "./shared";

/**
 * "Pausa el video": the TikTok pause challenge. A capsule hops between three
 * spots (Arya's mouth, a cheese and a slipper) on a frame-exact timeline, and
 * lands in the cheese for exactly one hold of a couple of frames. The replay
 * re-renders the same stage on a slowed clock and freezes on that hold, so the
 * frozen frame is pixel-for-pixel the frame a viewer could have paused on.
 * Every hop is a continuous arc of at least three frames: motion, no flicker.
 * Canvas coordinates throughout; text stays inside x 120–920.
 */
const FACE = { x: 540, y: 790, radius: 180 } as const;
const FLOOR_Y = 1330;
const CHEESE_X = 275;
const SLIPPER_X = 770;
const PILL_WIDTH = 150;
const TEXT_BOX = { left: 120, width: 800 } as const;
const REMATE_FLY_FRAMES = 12;
const PILL_DROP_FRAMES = 8;

export type SpotId = "mouth" | "cheese" | "near" | "slipper";

interface Point {
  x: number;
  y: number;
}

interface Pose extends Point {
  rotate: number;
}

/** Frames, not seconds: the cheese hold must be an exact frame count. */
export interface Hop {
  to: SpotId;
  /** Frames from the last resting frame to the landing frame. */
  travel: number;
  /** Frames spent resting at `to`, landing frame included (at least 1). */
  hold: number;
}

interface Landing {
  spot: SpotId;
  land: number;
  last: number;
  travel: number;
}

interface Line {
  text: string;
  from: number;
  to: number;
  pop?: boolean;
}

/** A type alias, not an interface: Remotion needs it assignable to Record<string, unknown>. */
export type PausaProps = {
  face: string;
  /** Where her face sits in the square photo, as fractions of its side. */
  faceCenter: Point;
  /** The fraction of the photo's side that fills the circle's diameter. */
  faceSpan: number;
  /** Her open mouth in the same photo, as fractions of its side. */
  mouth: Point;
  smugFace: string;
  smugCenter: Point;
  smugSpan: number;
  startSpot: SpotId;
  /** Last resting frame at `startSpot`; negative so frame 0 is mid-hop. */
  firstDepart: number;
  hops: Hop[];
  instruction: string;
  challengeEnd: number;
  faster: { text: string; from: number };
  replay: {
    from: number;
    /** Source frames shown before the cheese frame, slowed to fit `freezeAt`. */
    window: number;
    freezeAt: number;
    badge: string;
    callout: string;
  };
  remate: { from: number; smugAt: number; to: number; bubble: string };
  lines: Line[];
  cta: PosDemoProps["cta"];
  music: PosDemoProps["music"];
  duckAt: number;
  sfx: Sfx[];
  end: number;
};

/** Each hop's landing and last resting frame on the challenge clock. */
export function buildLandings({
  startSpot,
  firstDepart,
  hops,
}: Pick<PausaProps, "startSpot" | "firstDepart" | "hops">): Landing[] {
  return hops.reduce<Landing[]>(
    (landings, hop) => {
      const previous = landings[landings.length - 1];
      const land = previous.last + hop.travel;

      return [
        ...landings,
        { spot: hop.to, land, last: land + hop.hold - 1, travel: hop.travel },
      ];
    },
    [
      {
        spot: startSpot,
        land: Number.NEGATIVE_INFINITY,
        last: firstDepart,
        travel: 1,
      },
    ],
  );
}

/** The challenge frames on which the pill sits in the cheese. Throws unless there is exactly one cheese hold. */
export function cheeseFrames(props: PausaProps): number[] {
  const holds = buildLandings(props).filter(({ spot }) => spot === "cheese");

  if (holds.length !== 1) {
    throw new Error(`Pausa: expected one cheese hold, found ${holds.length}`);
  }

  const [{ land, last }] = holds;

  return Array.from({ length: last - land + 1 }, (_, index) => land + index);
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function photoSize(span: number): number {
  return (FACE.radius * 2) / span;
}

/** Where the pill rests at each spot. The mouth follows the photo's mouth. */
function spotPose(spot: SpotId, props: PausaProps): Pose {
  if (spot === "mouth") {
    const photo = photoSize(props.faceSpan);

    return {
      x: FACE.x + (props.mouth.x - props.faceCenter.x) * photo,
      y: FACE.y + (props.mouth.y - props.faceCenter.y) * photo,
      rotate: -8,
    };
  }

  if (spot === "cheese") {
    return { x: CHEESE_X + 12, y: 1180, rotate: -12 };
  }

  if (spot === "near") {
    return { x: 495, y: FLOOR_Y - 36, rotate: 6 };
  }

  return { x: SLIPPER_X - 42, y: 1262, rotate: 10 };
}

interface PillState extends Pose {
  squash: number;
  /** Spot the pill rests at, or null in the air. */
  restingAt: SpotId | null;
  /** Frames since the last landing, for spot bumps. */
  sinceLand: number;
  lastSpot: SpotId;
}

/** The pill on the challenge clock; `t` may be fractional (the replay). */
function pillAt(t: number, landings: Landing[], props: PausaProps): PillState {
  const index = landings.findIndex(({ last }) => t <= last);
  const current = landings[index === -1 ? landings.length - 1 : index];
  const resting = index === -1 || t >= current.land;

  if (resting) {
    const pose = spotPose(current.spot, props);
    const since = t - current.land;

    return {
      ...pose,
      squash: Number.isFinite(since) ? 1 - ramp(since, 0, 4) : 0,
      restingAt: current.spot,
      sinceLand: since,
      lastSpot: current.spot,
    };
  }

  const previous = landings[index - 1];
  const from = spotPose(previous.spot, props);
  const to = spotPose(current.spot, props);
  const p = (t - previous.last) / current.travel;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const arc = 150 + distance * 0.35;

  return {
    x: lerp(from.x, to.x, p),
    y: lerp(from.y, to.y, p) - arc * 4 * p * (1 - p),
    rotate: lerp(from.rotate, to.rotate, p) + (to.x >= from.x ? 180 : -180) * p,
    squash: 0,
    restingAt: null,
    sinceLand: t - previous.land,
    lastSpot: previous.spot,
  };
}

/** A quick 6 % bump on the spot that was just landed on. */
function bump(pill: PillState, spot: SpotId): number {
  if (pill.lastSpot !== spot || !Number.isFinite(pill.sinceLand)) {
    return 1;
  }

  return interpolate(pill.sinceLand, [0, 2, 6], [1.07, 1.04, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

export function Pausa(props: PausaProps) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const landings = buildLandings(props);
  const [cheeseFrame] = cheeseFrames(props);
  const replayFrom = sec(props.replay.from);
  const freezeAt = sec(props.replay.freezeAt);
  const remateFrom = sec(props.remate.from);

  const stageClock = (() => {
    if (frame < replayFrom) {
      return frame;
    }

    if (frame < freezeAt) {
      return interpolate(
        frame,
        [replayFrom, freezeAt],
        [cheeseFrame - props.replay.window, cheeseFrame],
      );
    }

    return cheeseFrame;
  })();
  const pill = pillAt(stageClock, landings, props);
  const isReplay = frame >= replayFrom && frame < remateFrom;

  return (
    <ShortFrame
      background={ARYA.colors.background}
      music={props.music}
      duckAt={props.duckAt}
      sfx={props.sfx}
    >
      <Floor />
      {frame < remateFrom ? (
        <Stage {...props} pill={pill} />
      ) : (
        <Sequence from={remateFrom} layout="none">
          <Remate {...props} start={pillAt(cheeseFrame, landings, props)} />
        </Sequence>
      )}

      {isReplay ? (
        <Sequence from={replayFrom} durationInFrames={remateFrom - replayFrom}>
          <ReplayTint />
          <Chip text={props.replay.badge} color={ARYA.colors.ink} />
        </Sequence>
      ) : null}

      <Sequence from={freezeAt} durationInFrames={remateFrom - freezeAt}>
        <FreezeMark pose={spotPose("cheese", props)} text={props.replay.callout} />
      </Sequence>

      <Sequence
        name={props.instruction}
        durationInFrames={sec(props.challengeEnd)}
      >
        <TopLine text={props.instruction} />
      </Sequence>

      <Sequence
        name={props.faster.text}
        from={sec(props.faster.from)}
        durationInFrames={sec(props.challengeEnd - props.faster.from)}
      >
        <Chip text={props.faster.text} color={CORAL} pop />
      </Sequence>

      {props.lines.map((line) => (
        <Sequence
          key={line.text}
          name={line.text}
          from={sec(line.from)}
          durationInFrames={sec(line.to - line.from)}
        >
          <TopLine text={line.text} pop={line.pop} />
        </Sequence>
      ))}

      <Sequence name="CTA" from={sec(props.cta.from)}>
        <TwoLineNoteEndCard cta={props.cta} />
      </Sequence>
    </ShortFrame>
  );
}

function Floor() {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: FLOOR_Y,
        width: 1080,
        height: 1920 - FLOOR_Y,
        backgroundColor: "#EADCC8",
        borderTop: "6px solid #DCC9AE",
      }}
    />
  );
}

/** The challenge layout on any clock: the slipper and the cheese sit on the floor, Arya above. */
function Stage(props: PausaProps & { pill: PillState }) {
  const { pill } = props;

  return (
    <>
      <FaceCircle
        src={props.face}
        center={props.faceCenter}
        span={props.faceSpan}
        scale={bump(pill, "mouth")}
      />
      <Slipper scale={bump(pill, "slipper")} />
      <CheeseBack scale={bump(pill, "cheese")} />
      <Pill pose={pill} squash={pill.squash} />
      <CheeseFront scale={bump(pill, "cheese")} />
    </>
  );
}

function FaceCircle({
  src,
  center,
  span,
  scale = 1,
  opacity = 1,
}: {
  src: string;
  center: Point;
  span: number;
  scale?: number;
  opacity?: number;
}) {
  const size = FACE.radius * 2;
  const photo = photoSize(span);

  return (
    <div
      style={{
        position: "absolute",
        left: FACE.x - FACE.radius,
        top: FACE.y - FACE.radius,
        width: size,
        height: size,
        borderRadius: "50%",
        overflow: "hidden",
        border: "9px solid #FFFFFF",
        boxSizing: "border-box",
        boxShadow: "0 14px 34px rgba(25, 38, 38, 0.22)",
        scale: String(scale),
        opacity,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          left: size / 2 - 9 - center.x * photo,
          top: size / 2 - 9 - center.y * photo,
          width: photo,
          height: photo,
          maxWidth: "none",
        }}
      />
    </div>
  );
}

function Pill({ pose, squash }: { pose: Pose; squash: number }) {
  const height = PILL_WIDTH * 0.44;

  return (
    <div
      style={{
        position: "absolute",
        left: pose.x - PILL_WIDTH / 2,
        top: pose.y - height / 2,
        width: PILL_WIDTH,
        height,
        rotate: `${pose.rotate}deg`,
        scale: `${1 + squash * 0.16} ${1 - squash * 0.22}`,
        filter: "drop-shadow(0 6px 8px rgba(25, 38, 38, 0.25))",
      }}
    >
      <Capsule width={PILL_WIDTH} />
    </div>
  );
}

const CHEESE_INK = "#9A7414";

/** Top face and the hole the pill drops into; drawn under the pill. */
function CheeseBack({ scale = 1, x = 0, y = 0 }: { scale?: number; x?: number; y?: number }) {
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        translate: `${x}px ${y}px`,
        scale: String(scale),
        transformOrigin: `${CHEESE_X}px ${FLOOR_Y}px`,
      }}
      aria-hidden
    >
      <ellipse cx={CHEESE_X} cy={FLOOR_Y + 4} rx={175} ry={16} fill="rgba(25, 38, 38, 0.12)" />
      <path
        d="M120 1200 L180 1128 L445 1176 L430 1222 Z"
        fill="#FBDD72"
        stroke={CHEESE_INK}
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <ellipse cx={CHEESE_X + 12} cy={1186} rx={66} ry={20} fill="#C9921A" />
    </svg>
  );
}

/** The front face, drawn over the pill so it sits inside the cheese. */
function CheeseFront({ scale = 1, x = 0, y = 0 }: { scale?: number; x?: number; y?: number }) {
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        translate: `${x}px ${y}px`,
        scale: String(scale),
        transformOrigin: `${CHEESE_X}px ${FLOOR_Y}px`,
      }}
      aria-hidden
    >
      <path
        d={`M120 1200 L430 1222 L430 ${FLOOR_Y} L120 ${FLOOR_Y} Z`}
        fill="#F4C542"
        stroke={CHEESE_INK}
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <circle cx={180} cy={1262} r={20} fill="#D9A520" />
      <circle cx={262} cy={1290} r={14} fill="#D9A520" />
      <circle cx={350} cy={1258} r={24} fill="#D9A520" />
      <circle cx={402} cy={1302} r={10} fill="#D9A520" />
      <circle cx={150} cy={1312} r={8} fill="#D9A520" />
    </svg>
  );
}

/** A pink fuzzy slipper; the pill lands in its opening, left of the toe cap. */
function Slipper({ scale = 1 }: { scale?: number }) {
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        scale: String(scale),
        transformOrigin: `${SLIPPER_X}px ${FLOOR_Y}px`,
      }}
      aria-hidden
    >
      <ellipse cx={SLIPPER_X} cy={FLOOR_Y + 4} rx={170} ry={16} fill="rgba(25, 38, 38, 0.12)" />
      <path
        d={`M610 ${FLOOR_Y - 8} Q600 1262 660 1250 L880 1236 Q930 1240 925 1290 Q920 ${FLOOR_Y - 4} 880 ${FLOOR_Y - 2} Z`}
        fill="#F2A7B8"
        stroke="#B85A72"
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <path
        d="M640 1272 Q660 1258 760 1252 L760 1290 Q700 1296 640 1290 Z"
        fill="#C96F86"
      />
      <path
        d={`M770 ${FLOOR_Y - 6} Q760 1190 850 1186 Q925 1192 925 1290 Q920 ${FLOOR_Y - 4} 880 ${FLOOR_Y - 4} Z`}
        fill="#F7C3CF"
        stroke="#B85A72"
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <circle cx={846} cy={1186} r={26} fill="#FFFFFF" stroke="#E7A2B3" strokeWidth={4} />
    </svg>
  );
}

/** The slowed replay reads as a replay: a faint cool wash, eased in, never flashed. */
function ReplayTint() {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "rgba(57, 172, 172, 0.10)",
        opacity: ramp(frame, 0, 8),
        pointerEvents: "none",
      }}
    />
  );
}

/** A teal ring round the frozen pill and the line pointing up at it. */
function FreezeMark({ pose, text }: { pose: Pose; text: string }) {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 9);
  const breathe = 1 + 0.03 * Math.sin((frame / 30) * Math.PI * 2);

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: pose.x - 120,
          top: pose.y - 92,
          width: 240,
          height: 184,
          borderRadius: "50%",
          border: `10px solid ${TEAL}`,
          boxSizing: "border-box",
          opacity: enter,
          scale: String(interpolate(enter, [0, 1], [1.5, 1]) * breathe),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: TEXT_BOX.left,
          top: FLOOR_Y + 36,
          width: 330,
          textAlign: "center",
          fontFamily: POPPINS,
          fontSize: 60,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          color: ARYA.colors.ink,
          opacity: enter,
          translate: `0 ${interpolate(enter, [0, 1], [24, 0])}px`,
        }}
      >
        {text}
      </div>
    </>
  );
}

/**
 * The punchline on its own clock: the cheese hops into her mouth and leaves
 * the pill behind on the floor, then her smug face asks which pill.
 */
function Remate(props: PausaProps & { start: PillState }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const smugAt = sec(props.remate.smugAt - props.remate.from);
  const mouth = spotPose("mouth", props);
  const fly = ramp(frame, 0, REMATE_FLY_FRAMES, Easing.inOut(Easing.quad));
  const flyX = lerp(0, mouth.x - CHEESE_X, fly);
  const flyY = lerp(0, mouth.y - FLOOR_Y + 60, fly) - 260 * 4 * fly * (1 - fly);
  const cheeseScale = lerp(1, 0.32, fly);
  const cheeseGone = frame >= REMATE_FLY_FRAMES;
  const chomp = interpolate(
    frame,
    [REMATE_FLY_FRAMES, REMATE_FLY_FRAMES + 3, REMATE_FLY_FRAMES + 7, REMATE_FLY_FRAMES + 11],
    [1, 1.1, 0.97, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const drop = ramp(frame, 2, 2 + PILL_DROP_FRAMES, Easing.in(Easing.quad));
  const floorY = FLOOR_Y - 34;
  const settle = interpolate(
    frame,
    [2 + PILL_DROP_FRAMES, 2 + PILL_DROP_FRAMES + 4, 2 + PILL_DROP_FRAMES + 8],
    [0, -18, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const lonely = frame > smugAt ? Math.sin((frame - smugAt) / 5) * 4 : 0;
  const pillPose: Pose = {
    x: props.start.x,
    y: lerp(props.start.y, floorY, drop) + settle,
    rotate: lerp(props.start.rotate, 0, drop) + lonely,
  };
  const smug = ramp(frame, smugAt, smugAt + 6);
  // The front face hides the pill's lower half only while the cheese still holds it.
  const isPillInCheese = frame < 2;
  const pill = (
    <Pill
      pose={pillPose}
      squash={props.start.squash * (1 - ramp(frame, 0, 4))}
    />
  );

  return (
    <>
      <FaceCircle
        src={props.face}
        center={props.faceCenter}
        span={props.faceSpan}
        scale={chomp}
      />
      <FaceCircle
        src={props.smugFace}
        center={props.smugCenter}
        span={props.smugSpan}
        opacity={smug}
      />
      <Slipper />
      {cheeseGone ? null : (
        <CheeseBack scale={cheeseScale} x={flyX} y={flyY} />
      )}
      {isPillInCheese ? pill : null}
      {cheeseGone ? null : (
        <CheeseFront scale={cheeseScale} x={flyX} y={flyY} />
      )}
      {isPillInCheese ? null : pill}
      <Sequence
        from={smugAt}
        durationInFrames={sec(props.remate.to - props.remate.smugAt)}
        layout="none"
      >
        <SpeechBubble text={props.remate.bubble} />
      </Sequence>
    </>
  );
}

/** A white bubble left of her face, its tail pointing at her. */
function SpeechBubble({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 7);
  const width = 330;

  return (
    <div
      style={{
        position: "absolute",
        left: FACE.x - FACE.radius - width - 4,
        top: FACE.y - 150,
        width,
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [0.6, 1])),
        transformOrigin: "100% 60%",
      }}
    >
      <div
        style={{
          padding: "22px 20px",
          borderRadius: 34,
          backgroundColor: "#FFFFFF",
          boxShadow: "0 10px 26px rgba(25, 38, 38, 0.18)",
          fontFamily: POPPINS,
          fontSize: 50,
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: "-0.02em",
          textAlign: "center",
          color: ARYA.colors.ink,
          whiteSpace: "pre-line",
        }}
      >
        {text}
      </div>
      <svg
        width={40}
        height={44}
        viewBox="0 0 40 44"
        style={{ position: "absolute", right: -30, top: 56 }}
        aria-hidden
      >
        <path d="M0 4 L38 22 L0 40 Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

/** A rounded label under the top line: "Más rápido…" and the replay badge. */
function Chip({ text, color, pop = false }: { text: string; color: string; pop?: boolean }) {
  const frame = useCurrentFrame();
  const enter = pop ? ramp(frame, 0, 8) : ramp(frame, 0, 6);
  const isDark = color === ARYA.colors.ink;

  return (
    <div
      style={{
        position: "absolute",
        top: 482,
        left: TEXT_BOX.left,
        width: TEXT_BOX.width,
        display: "flex",
        justifyContent: "center",
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [pop ? 1.3 : 0.9, 1])),
      }}
    >
      <div
        style={{
          padding: "10px 30px",
          borderRadius: 999,
          backgroundColor: color,
          fontFamily: POPPINS,
          fontSize: 46,
          fontWeight: 700,
          letterSpacing: "-0.01em",
          color: isDark ? "#FFFFFF" : ARYA.colors.ink,
        }}
      >
        {text}
      </div>
    </div>
  );
}

function TopLine({ text, pop = false }: { text: string; pop?: boolean }) {
  const frame = useCurrentFrame();
  const enter = pop ? ramp(frame, 0, 8) : 1;

  return (
    <div
      style={{
        position: "absolute",
        top: 236,
        height: 230,
        left: TEXT_BOX.left,
        width: TEXT_BOX.width,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 68,
        fontWeight: 700,
        lineHeight: 1.08,
        letterSpacing: "-0.03em",
        whiteSpace: "pre-line",
        color: ARYA.colors.ink,
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [1.25, 1])),
      }}
    >
      {text}
    </div>
  );
}
