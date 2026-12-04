import type { LaberintoProps } from "../arya-shorts/laberinto";
import { SFX } from "../template/schema";

/**
 * 39 · El laberinto de Arya (AV-20261206-el-laberinto). No voice.
 * `01-arya-cara.jpg` is the original 2024-01-19-102827.jpg (Arya in the brown
 * striped sweater looking up from the wood floor), auto-rotated to 3024×4032,
 * cropped to the 1680 px square at (540, 1360) and scaled to 800×800. Her eyes
 * sit near y 370 and her nose near (455, 505), so the circle centres on
 * (0.5, 0.48) and spans 0.88 of the photo to keep the tips of her ears.
 *
 * The maze is 7×7 cells. It came from a seeded spanning-tree generator (seed
 * 2469) with two tree edges walled back in, which splits it into three regions,
 * one per entrance. `solveMaze` re-checks that on every render:
 *   A: 12 cells, dead end at row 5 col 1, one wall above the cheese's cell
 *   B: 15 cells down the middle, then left along the bottom row to the exit
 *      under col 1 (the answer)
 *   C:  8 cells down the right edge to a dead end, where the capsule waits
 * (rows and cols count from 0 at the top left).
 * Traces run A, C, B so the answer comes last. Each line holds for about
 * 13 characters per second or slower.
 */
const DIR = "videos/arya/av-20261206-el-laberinto";
const KNOCK = "sfx/arya/knock.mp3";
const TICK = "sfx/tick.mp3";

const A = 0;
const B = 1;
const C = 2;

const TIMER_END = 6;
const TRACE_SECONDS = 1;
const TRACE_A = 6.6;
const TRACE_C = 8.45;
const TRACE_B = 10.3;
const TWIST_AT = 12;
const BETRAYAL_AT = 12.5;
const ASK_AT = 14;
const CTA_AT = 16;

const TICKS = Array.from({ length: TIMER_END * 2 }, (_, index) => index * 0.5);

export const aryaElLaberintoProps: LaberintoProps = {
  face: `${DIR}/01-arya-cara.jpg`,
  faceCenter: { x: 0.5, y: 0.48 },
  faceSpan: 0.88,
  maze: {
    grid: [
      "### ### ### ###",
      "#   # #   #   #",
      "### # # ##### #",
      "# #   # #   # #",
      "# ### # # # # #",
      "#     # # #   #",
      "# ##### ##### #",
      "# #     #   # #",
      "# ##### # # # #",
      "#     #   # # #",
      "##### # ### # #",
      "# #   # # # # #",
      "# ####### # # #",
      "#           # #",
      "### ###########",
    ],
    entrances: [
      { label: "A", col: 1 },
      { label: "B", col: 3 },
      { label: "C", col: 5 },
    ],
    goalCol: 1,
  },
  deadEndItems: [{ entrance: C, kind: "pill" }],
  drawIn: 1,
  timerEnd: TIMER_END,
  traces: [
    { entrance: A, from: TRACE_A, to: TRACE_A + TRACE_SECONDS },
    { entrance: C, from: TRACE_C, to: TRACE_C + TRACE_SECONDS },
    { entrance: B, from: TRACE_B, to: TRACE_B + TRACE_SECONDS },
  ],
  twistAt: TWIST_AT,
  lines: [
    { text: "¿Qué entrada\nlleva al queso?", from: 0, to: 3 },
    { text: "Solo tienes\n6 segundos 👀", from: 3, to: TIMER_END },
    { text: "¡Tiempo!", from: TIMER_END, to: TRACE_A, pop: true },
    { text: "Entrada A", from: TRACE_A, to: TRACE_C, pop: true },
    { text: "Entrada C", from: TRACE_C, to: TRACE_B, pop: true },
    { text: "Entrada B", from: TRACE_B, to: TWIST_AT, pop: true },
    {
      text: "Plot twist: el queso\nescondía la pastilla",
      from: TWIST_AT,
      to: ASK_AT,
      pop: true,
    },
    {
      text: "¿Cuál elegiste?\nA, B o C 👇",
      from: ASK_AT,
      to: CTA_AT,
      pop: true,
    },
  ],
  bubbles: [
    {
      text: "¡Casi! 😩",
      from: TRACE_A + TRACE_SECONDS,
      to: TRACE_C,
      reaction: "tilt",
    },
    {
      text: "¡Ni loca! 🙅‍♀️",
      from: TRACE_C + TRACE_SECONDS,
      to: TRACE_B,
      reaction: "shake",
    },
    {
      text: "¡ESO! 🧀",
      from: TRACE_B + TRACE_SECONDS,
      to: TWIST_AT,
      reaction: "hop",
    },
    { text: "¿Otra vez? 😑", from: BETRAYAL_AT, to: ASK_AT, reaction: "shake" },
  ],
  cta: {
    from: CTA_AT,
    logo: "videos/arya/logo.png",
    line1: "",
    line2: "Arya",
    note: "Recordatorio de pastillas\npara mascotas",
    pill: "Enlace en la bio",
    sfx: [{ sound: SFX.softHit, at: 0, volume: 0.3 }],
    revealAt: { line2: CTA_AT, note: CTA_AT + 0.25, pill: CTA_AT + 0.5 },
  },
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.7 },
  duckAt: TIMER_END,
  sfx: [
    ...TICKS.map((at) => ({
      sound: TICK,
      at,
      volume: at >= TIMER_END - 2 ? 0.75 : 0.5,
    })),
    { sound: KNOCK, at: TIMER_END, volume: 0.9 },
    { sound: SFX.softHit, at: TIMER_END, volume: 0.35 },
    ...[TRACE_A, TRACE_C, TRACE_B].map((at) => ({
      sound: SFX.whoosh,
      at,
      volume: 0.16,
    })),
    { sound: SFX.softHit, at: TRACE_A + TRACE_SECONDS, volume: 0.45 },
    { sound: SFX.pop, at: TRACE_A + TRACE_SECONDS, volume: 0.4 },
    { sound: SFX.softHit, at: TRACE_C + TRACE_SECONDS, volume: 0.45 },
    { sound: SFX.pop, at: TRACE_C + TRACE_SECONDS, volume: 0.4 },
    { sound: SFX.ding, at: TRACE_B + TRACE_SECONDS, volume: 0.45 },
    { sound: SFX.pop, at: TWIST_AT, volume: 0.55 },
    { sound: KNOCK, at: TWIST_AT, volume: 0.6 },
    { sound: SFX.softHit, at: BETRAYAL_AT, volume: 0.35 },
    { sound: SFX.pop, at: ASK_AT, volume: 0.4 },
  ],
  end: CTA_AT + 2,
};
