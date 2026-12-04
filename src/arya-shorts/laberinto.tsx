import { useMemo } from "react";
import {
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PosDemoProps, Sfx } from "../template/schema";
import { TwoLineNoteEndCard } from "./cual-falta";
import { type Cell, type MazeSpec, solveMaze } from "./maze";
import {
  ARYA,
  Capsule,
  centered,
  POPPINS,
  ramp,
  ShortFrame,
  TEAL,
  useSeconds,
} from "./shared";

/**
 * "El laberinto de Arya": a real grid maze under a round cutout of Arya's
 * face. Three entrances on top, the cheese under the single exit at the
 * bottom. `solveMaze` checks on every render that exactly one entrance
 * reaches the exit (and that the three never connect), and it derives each
 * dot's route: to the cheese for the answer, to the deepest dead end for the
 * others. Canvas coordinates throughout.
 */
const TITLE_BAND = { top: 232, height: 160 } as const;
const TIMER = { top: 404, height: 16, left: 130, width: 820 } as const;
const FACE = { x: 540, y: 552, radius: 112 } as const;
const BUBBLE = { right: 392, top: 468, width: 350 } as const;
const MAZE = { top: 756, cell: 92, wall: 18, padding: 26 } as const;
const LABEL = { radius: 36, gap: 50 } as const;
const GOAL_DROP = 62;
const INK = "#2F3B3B";
const WRONG = "#E4553A";
const TRACE_WIDTH = 24;

type Reaction = "shake" | "tilt" | "hop";

interface Point {
  x: number;
  y: number;
}

interface Trace {
  /** Index into `maze.entrances`. */
  entrance: number;
  from: number;
  to: number;
}

interface Line {
  text: string;
  from: number;
  to: number;
  pop?: boolean;
}

interface Bubble {
  text: string;
  from: number;
  to: number;
  reaction: Reaction;
}

interface DeadEndItem {
  /** The capsule sits at the end of this entrance's dead end. */
  entrance: number;
  kind: "pill";
}

/** A type alias, not an interface: Remotion needs it assignable to Record<string, unknown>. */
export type LaberintoProps = {
  face: string;
  /** Where her face sits in the square photo, as fractions of its side. */
  faceCenter: Point;
  /** The fraction of the photo's side that fills the circle's diameter. */
  faceSpan: number;
  maze: MazeSpec;
  deadEndItems: DeadEndItem[];
  /** Seconds the walls take to finish drawing; they are part-drawn on frame 0. */
  drawIn: number;
  timerEnd: number;
  traces: Trace[];
  /** The cheese splits open and shows the pill inside. */
  twistAt: number;
  lines: Line[];
  bubbles: Bubble[];
  cta: PosDemoProps["cta"];
  music: PosDemoProps["music"];
  duckAt: number;
  sfx: Sfx[];
  end: number;
};

interface Layout {
  left: number;
  bottom: number;
  center: (cell: Cell) => Point;
  goal: Point;
}

function layoutFor(rows: number, cols: number, goalCol: number): Layout {
  const left = (1080 - cols * MAZE.cell) / 2;
  const bottom = MAZE.top + rows * MAZE.cell;
  const center = ({ row, col }: Cell) => ({
    x: left + (col + 0.5) * MAZE.cell,
    y: MAZE.top + (row + 0.5) * MAZE.cell,
  });

  return {
    left,
    bottom,
    center,
    goal: { x: left + (goalCol + 0.5) * MAZE.cell, y: bottom + GOAL_DROP },
  };
}

/** The dot's polyline: from under the letter, through each cell, and out to the cheese. */
function routePoints(
  route: Cell[],
  layout: Layout,
  reachesGoal: boolean,
): Point[] {
  const cells = route.map(layout.center);
  const entry = { x: cells[0].x, y: MAZE.top - LABEL.gap + LABEL.radius };

  return reachesGoal
    ? [entry, ...cells, { x: layout.goal.x, y: layout.goal.y - 20 }]
    : [entry, ...cells];
}

function pointAlong(points: Point[], fraction: number): Point {
  const lengths = points
    .slice(1)
    .map((point, index) =>
      Math.hypot(point.x - points[index].x, point.y - points[index].y),
    );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let left = Math.min(Math.max(fraction, 0), 1) * total;

  for (let index = 0; index < lengths.length; index++) {
    if (left <= lengths[index] || index === lengths.length - 1) {
      const t = lengths[index] ? Math.min(left / lengths[index], 1) : 1;
      const a = points[index];
      const b = points[index + 1];

      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }

    left -= lengths[index];
  }

  return points[points.length - 1];
}

export function Laberinto(props: LaberintoProps) {
  const sec = useSeconds();
  const solved = useMemo(() => solveMaze(props.maze), [props.maze]);
  const layout = layoutFor(solved.rows, solved.cols, props.maze.goalCol);
  const routes = solved.routes.map((route, index) =>
    routePoints(route, layout, index === solved.answer),
  );

  return (
    <ShortFrame
      background={ARYA.colors.background}
      music={props.music}
      duckAt={props.duckAt}
      sfx={props.sfx}
    >
      <Board {...props} solvedRows={solved.rows} solvedCols={solved.cols} />
      <MazeWalls {...props} walls={solved.walls} layout={layout} />
      <DeadEnds
        {...props}
        routes={routes}
        answer={solved.answer}
      />
      <Goal {...props} layout={layout} answer={solved.answer} />
      <Traces {...props} routes={routes} answer={solved.answer} />
      <EntranceLabels {...props} layout={layout} />
      <Face {...props} />
      <TimerBar end={props.timerEnd} />

      {props.bubbles.map((bubble) => (
        <Sequence
          key={bubble.text}
          name={bubble.text}
          from={sec(bubble.from)}
          durationInFrames={sec(bubble.to - bubble.from)}
        >
          <SpeechBubble text={bubble.text} />
        </Sequence>
      ))}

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

/** White card under the maze so the walls read against the cream page. */
function Board({
  solvedRows,
  solvedCols,
}: LaberintoProps & { solvedRows: number; solvedCols: number }) {
  const width = solvedCols * MAZE.cell + MAZE.padding * 2;

  return (
    <div
      style={{
        position: "absolute",
        top: MAZE.top - MAZE.padding,
        ...centered(width),
        height: solvedRows * MAZE.cell + MAZE.padding * 2,
        borderRadius: 34,
        backgroundColor: "#FFFFFF",
        boxShadow: "0 16px 40px rgba(25, 38, 38, 0.14)",
      }}
    />
  );
}

function MazeWalls({
  walls,
  layout,
  drawIn,
}: LaberintoProps & { walls: ReturnType<typeof solveMaze>["walls"]; layout: Layout }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const drawn = interpolate(
    ramp(frame, 0, sec(drawIn), Easing.out(Easing.quad)),
    [0, 1],
    [0.45, 1],
  );
  const toX = (x: number) => layout.left + x * MAZE.cell;
  const toY = (y: number) => MAZE.top + y * MAZE.cell;

  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      {walls.map((wall) => (
        <line
          key={`${wall.x1}-${wall.y1}-${wall.x2}-${wall.y2}`}
          x1={toX(wall.x1)}
          y1={toY(wall.y1)}
          x2={toX(wall.x2)}
          y2={toY(wall.y2)}
          pathLength={1}
          stroke={INK}
          strokeWidth={MAZE.wall}
          strokeLinecap="square"
          strokeDasharray={`${drawn} 2`}
        />
      ))}
    </svg>
  );
}

function EntranceLabels({ maze, layout }: LaberintoProps & { layout: Layout }) {
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      {maze.entrances.map(({ label, col }) => {
        const x = layout.left + (col + 0.5) * MAZE.cell;
        const y = MAZE.top - LABEL.gap;

        return (
          <g key={label}>
            <circle
              cx={x}
              cy={y}
              r={LABEL.radius}
              fill={INK}
              stroke="#FFFFFF"
              strokeWidth={6}
            />
            <text
              x={x}
              y={y + 15}
              textAnchor="middle"
              fontFamily={POPPINS}
              fontWeight={700}
              fontSize={42}
              fill="#FFFFFF"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Traces({
  traces,
  routes,
  answer,
}: LaberintoProps & { routes: Point[][]; answer: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();

  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      {traces.map((trace, index) => {
        const start = sec(trace.from);
        const end = sec(trace.to);

        if (frame < start) {
          return null;
        }

        const points = routes[trace.entrance];
        const color = trace.entrance === answer ? TEAL : WRONG;
        const progress = ramp(frame, start, end, Easing.inOut(Easing.quad));
        const next = traces[index + 1];
        const fade = next
          ? 1 - ramp(frame, sec(next.from), sec(next.from) + 8)
          : 1;
        const dot = pointAlong(points, progress);

        return (
          <g key={`trace-${trace.entrance}`} opacity={fade}>
            <polyline
              points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
              pathLength={1}
              fill="none"
              stroke={color}
              strokeWidth={TRACE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${progress} 2`}
              opacity={0.9}
            />
            {frame <= end + 6 ? (
              <circle
                cx={dot.x}
                cy={dot.y}
                r={22}
                fill={color}
                stroke="#FFFFFF"
                strokeWidth={7}
                opacity={1 - ramp(frame, end, end + 6)}
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/** Capsules waiting in dead ends, and a red badge where each wrong dot stops. */
function DeadEnds({
  deadEndItems,
  traces,
  routes,
  answer,
}: LaberintoProps & { routes: Point[][]; answer: number }) {
  const sec = useSeconds();

  return (
    <>
      {deadEndItems.map((item) => {
        const end = routes[item.entrance][routes[item.entrance].length - 1];

        return (
          <div
            key={`item-${item.entrance}`}
            style={{
              position: "absolute",
              left: end.x - 34,
              top: end.y - 15,
            }}
          >
            <Capsule width={68} rotate={-18} />
          </div>
        );
      })}

      {traces
        .filter(({ entrance }) => entrance !== answer)
        .map((trace) => {
          const end = routes[trace.entrance][routes[trace.entrance].length - 1];

          return (
            <Sequence
              key={`badge-${trace.entrance}`}
              from={sec(trace.to)}
              layout="none"
            >
              <div
                style={{
                  position: "absolute",
                  left: end.x + 6,
                  top: end.y - 58,
                }}
              >
                <Badge isRight={false} />
              </div>
            </Sequence>
          );
        })}
    </>
  );
}

function Goal({
  layout,
  traces,
  answer,
  twistAt,
}: LaberintoProps & { layout: Layout; answer: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const trace = traces.find(({ entrance }) => entrance === answer);
  const arrival = trace ? sec(trace.to) : Number.POSITIVE_INFINITY;
  const bump =
    frame >= arrival
      ? interpolate(frame - arrival, [0, 5, 12], [1, 1.18, 1], {
          extrapolateRight: "clamp",
        })
      : 1;
  const twistGrow = 1 + 0.25 * ramp(frame, sec(twistAt), sec(twistAt) + 10);
  const width = 190;
  const height = 150;

  return (
    <div
      style={{
        position: "absolute",
        left: layout.goal.x - width / 2,
        top: layout.goal.y - height / 2,
        width,
        height,
        scale: String(0.72 * bump * twistGrow),
      }}
    >
      <Cheese splitAt={sec(twistAt)} />
      {trace ? (
        <Sequence from={arrival} layout="none">
          <div style={{ position: "absolute", right: -18, top: -24 }}>
            <Badge isRight />
          </div>
        </Sequence>
      ) : null}
    </div>
  );
}

function Badge({ isRight }: { isRight: boolean }) {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 8);

  return (
    <svg
      width={64}
      height={64}
      viewBox="0 0 68 68"
      style={{
        display: "block",
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [1.6, 1])),
      }}
      aria-hidden
    >
      <circle
        cx={34}
        cy={34}
        r={29}
        fill={isRight ? TEAL : WRONG}
        stroke="#FFFFFF"
        strokeWidth={5}
      />
      {isRight ? (
        <path
          d="M21 35 L30 44 L47 25"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M24 24 L44 44 M44 24 L24 44"
          stroke="#FFFFFF"
          strokeWidth={7}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

const CHEESE_SHAPE = "M8 92 L150 92 L150 52 L28 18 Q10 22 8 40 Z";
const CHEESE_TOP = "M8 40 L28 18 L150 52 L130 62 Z";

/** `que-camino.tsx`'s wedge: at `splitAt` its halves part and a capsule shows inside. */
function Cheese({ splitAt }: { splitAt: number }) {
  const frame = useCurrentFrame();
  const split = ramp(frame, splitAt, splitAt + 12);
  const capsule = ramp(frame, splitAt + 4, splitAt + 14);

  const half = (side: "left" | "right") => (
    <svg
      width={170}
      height={110}
      viewBox="0 0 160 104"
      style={{
        position: "absolute",
        left: 10,
        top: 20,
        overflow: "visible",
        translate: `${(side === "left" ? -48 : 48) * split}px 0`,
        rotate: `${(side === "left" ? -9 : 9) * split}deg`,
      }}
      aria-hidden
    >
      <defs>
        <clipPath id={`maze-cheese-${side}`}>
          <rect
            x={side === "left" ? -20 : 80}
            y={-20}
            width={100}
            height={140}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#maze-cheese-${side})`}>
        <path
          d={CHEESE_SHAPE}
          fill="#F4C542"
          stroke="#9A7414"
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <path
          d={CHEESE_TOP}
          fill="#FBDD72"
          stroke="#9A7414"
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <circle cx={42} cy={72} r={9} fill="#D9A520" />
        <circle cx={112} cy={78} r={7} fill="#D9A520" />
        <circle cx={78} cy={66} r={5} fill="#D9A520" />
        <circle cx={132} cy={70} r={4} fill="#D9A520" />
        {side === "left" ? null : (
          <path
            d="M80 30 L80 92"
            stroke="#9A7414"
            strokeWidth={4}
            opacity={split}
          />
        )}
      </g>
    </svg>
  );

  return (
    <>
      {half("left")}
      {half("right")}
      <div
        style={{
          position: "absolute",
          left: 40,
          top: 64,
          opacity: capsule,
          scale: String(interpolate(capsule, [0, 1], [0.4, 1])),
        }}
      >
        <Capsule width={110} rotate={-10} />
      </div>
    </>
  );
}

function Face({ face, faceCenter, faceSpan, bubbles }: LaberintoProps) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const size = FACE.radius * 2;
  const photo = size / faceSpan;
  const motion = bubbles.reduce(
    (sum, bubble) => {
      const local = frame - sec(bubble.from);

      if (local < 0 || local > sec(bubble.to - bubble.from)) {
        return sum;
      }

      if (bubble.reaction === "shake") {
        const decay = 1 - ramp(local, 0, 18, Easing.linear);

        return {
          ...sum,
          rotate: sum.rotate + Math.sin(local * 1.3) * 7 * decay,
        };
      }

      if (bubble.reaction === "tilt") {
        return { ...sum, rotate: sum.rotate - 11 * ramp(local, 0, 9) };
      }

      const hop = interpolate(local, [0, 5, 10, 14, 18], [0, -26, 0, -10, 0], {
        extrapolateRight: "clamp",
      });

      return { ...sum, lift: sum.lift + hop };
    },
    { rotate: 0, lift: 0 },
  );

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
        border: "8px solid #FFFFFF",
        boxSizing: "border-box",
        boxShadow: "0 14px 34px rgba(25, 38, 38, 0.22)",
        rotate: `${motion.rotate}deg`,
        translate: `0 ${motion.lift}px`,
      }}
    >
      <Img
        src={staticFile(face)}
        style={{
          position: "absolute",
          left: size / 2 - 8 - faceCenter.x * photo,
          top: size / 2 - 8 - faceCenter.y * photo,
          width: photo,
          height: photo,
          maxWidth: "none",
        }}
      />
    </div>
  );
}

/** A white bubble left of her face, its tail pointing at her. */
function SpeechBubble({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 7);

  return (
    <div
      style={{
        position: "absolute",
        left: BUBBLE.right - BUBBLE.width,
        top: BUBBLE.top,
        width: BUBBLE.width,
        opacity: enter,
        scale: String(interpolate(enter, [0, 1], [0.6, 1])),
        transformOrigin: "100% 60%",
      }}
    >
      <div
        style={{
          padding: "22px 24px",
          borderRadius: 34,
          backgroundColor: "#FFFFFF",
          boxShadow: "0 10px 26px rgba(25, 38, 38, 0.18)",
          fontFamily: POPPINS,
          fontSize: 46,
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
        style={{ position: "absolute", right: -30, top: 40 }}
        aria-hidden
      >
        <path d="M0 4 L38 22 L0 40 Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

/** Drains from full to empty by `end`, turning red for the last two seconds. */
function TimerBar({ end }: { end: number }) {
  const frame = useCurrentFrame();
  const sec = useSeconds();
  const left = interpolate(frame, [0, sec(end)], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isLate = frame >= sec(end - 2);
  const flash =
    frame >= sec(end) ? 1 - ramp(frame, sec(end), sec(end) + 12) : 0;

  return (
    <div
      style={{
        position: "absolute",
        top: TIMER.top,
        left: TIMER.left,
        width: TIMER.width,
        height: TIMER.height,
        borderRadius: 999,
        backgroundColor: `rgba(228, 85, 58, ${0.18 + flash * 0.6})`,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${left * 100}%`,
          height: "100%",
          borderRadius: 999,
          backgroundColor: isLate ? WRONG : TEAL,
        }}
      />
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
        top: TITLE_BAND.top,
        height: TITLE_BAND.height,
        ...centered(800),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: POPPINS,
        fontSize: 70,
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
