import {
  buildLandings,
  cheeseFrames,
  type Hop,
  type PausaProps,
} from "../arya-shorts/pausa";
import { SFX } from "../template/schema";

/**
 * 44 · Pausa el video (AV-20261211-pausa-el-video). No voice, Spanish.
 * The TikTok pause challenge: pause when the pill is in the cheese.
 *
 * Media (all derivatives; Arya's face is cropped and scaled, never edited):
 * - `01-arya-boca.jpg`: photos/arya-2.jpg (Arya smiling on the couch, tongue
 *   out), the 300 px square at (245, 200) scaled to 600×600. Face middle
 *   ≈ (0.48, 0.50), open mouth and tongue ≈ (0.44, 0.68).
 * - `02-arya-presumida.jpg`: original 20260821_212437.jpg (nose up on the bed),
 *   auto-rotated to 3000×4000, the 1440 px square at (1000, 280) scaled to
 *   800×800. Nose ≈ (0.54, 0.46).
 * - `03-boing.mp3`: a 0.32 s spring "boing" synthesised with ffmpeg aevalsrc.
 *
 * Hops are frames. The pill rests in the cheese only on the three frames that
 * `cheeseFrames` returns (170 to 172, 5.67 s, 100 ms); "near" lands it on the floor
 * touching the cheese to tease. `cheeseFrames` throws at load if the hop list
 * ever holds in the cheese more or less than once. Every hop travels at least
 * four frames, so the motion never flickers. Each line holds for about
 * 13 characters per second per line or slower.
 */
const DIR = "videos/arya/av-20261211-pausa-el-video";
const BOING = `${DIR}/03-boing.mp3`;
const KNOCK = "sfx/arya/knock.mp3";

const HOPS: Hop[] = [
  { to: "slipper", travel: 16, hold: 8 },
  { to: "near", travel: 15, hold: 7 },
  { to: "mouth", travel: 14, hold: 7 },
  { to: "slipper", travel: 13, hold: 6 },
  { to: "mouth", travel: 12, hold: 6 },
  { to: "near", travel: 11, hold: 5 },
  { to: "slipper", travel: 10, hold: 5 },
  { to: "mouth", travel: 9, hold: 4 },
  { to: "slipper", travel: 9, hold: 4 },
  { to: "near", travel: 8, hold: 3 },
  { to: "mouth", travel: 8, hold: 3 },
  { to: "cheese", travel: 7, hold: 3 },
  { to: "slipper", travel: 7, hold: 3 },
  { to: "mouth", travel: 6, hold: 3 },
  { to: "near", travel: 6, hold: 2 },
  { to: "slipper", travel: 5, hold: 2 },
  { to: "mouth", travel: 5, hold: 2 },
  { to: "slipper", travel: 5, hold: 2 },
  { to: "near", travel: 4, hold: 2 },
  { to: "mouth", travel: 4, hold: 2 },
  { to: "slipper", travel: 4, hold: 2 },
  { to: "mouth", travel: 4, hold: 2 },
  { to: "slipper", travel: 4, hold: 12 },
];

const FPS = 30;
const CHALLENGE_END = 8.0;
const FASTER_AT = 3.6;
const REPLAY_AT = CHALLENGE_END;
const REPLAY_WINDOW = 24;
const FREEZE_AT = 10.0;
const REMATE_AT = 11.2;
const FLY_FRAMES = 12;
const SMUG_AT = 12.8;
const ASK_AT = 14.0;
const CTA_AT = 16.0;

const base = {
  face: `${DIR}/01-arya-boca.jpg`,
  faceCenter: { x: 0.48, y: 0.52 },
  faceSpan: 0.9,
  mouth: { x: 0.44, y: 0.68 },
  smugFace: `${DIR}/02-arya-presumida.jpg`,
  smugCenter: { x: 0.53, y: 0.5 },
  smugSpan: 0.82,
  startSpot: "mouth",
  firstDepart: -9,
  hops: HOPS,
} satisfies Pick<
  PausaProps,
  | "face"
  | "faceCenter"
  | "faceSpan"
  | "mouth"
  | "smugFace"
  | "smugCenter"
  | "smugSpan"
  | "startSpot"
  | "firstDepart"
  | "hops"
>;

const landings = buildLandings(base).slice(1);
const challengeLandings = landings.filter(
  ({ land }) => land >= 0 && land < CHALLENGE_END * FPS,
);
const cheeseFrame = landings.find(({ spot }) => spot === "cheese")?.land ?? 0;

/** A challenge frame's moment on the slowed replay clock, in seconds. */
function onReplay(sourceFrame: number): number {
  const progress =
    (sourceFrame - (cheeseFrame - REPLAY_WINDOW)) / REPLAY_WINDOW;

  return REPLAY_AT + progress * (FREEZE_AT - REPLAY_AT);
}

const replayLandings = landings
  .filter(
    ({ land }) => land > cheeseFrame - REPLAY_WINDOW && land < cheeseFrame,
  )
  .map(({ land }) => onReplay(land));

export const aryaPausaElVideoProps: PausaProps = {
  ...base,
  instruction: "Pausa cuando la\npastilla esté\nen el queso 🧀",
  challengeEnd: CHALLENGE_END,
  faster: { text: "Más rápido… 😵", from: FASTER_AT },
  replay: {
    from: REPLAY_AT,
    window: REPLAY_WINDOW,
    freezeAt: FREEZE_AT,
    badge: "⏪ Repetición lenta",
    callout: "Era aquí 👆",
  },
  remate: {
    from: REMATE_AT,
    smugAt: SMUG_AT,
    to: ASK_AT,
    bubble: "¿Qué\npastilla? 😇",
  },
  lines: [
    { text: "¿La pausaste?", from: REPLAY_AT, to: REMATE_AT, pop: true },
    { text: "Arya sí\nlo logró 😋", from: REMATE_AT, to: SMUG_AT, pop: true },
    { text: "¿Lo lograste?\nSí o no 👇", from: ASK_AT, to: CTA_AT, pop: true },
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
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.58 },
  duckAt: REPLAY_AT,
  sfx: [
    ...challengeLandings.map(({ land }) => ({
      sound: BOING,
      at: land / FPS,
      volume: 0.4,
    })),
    { sound: SFX.pop, at: FASTER_AT, volume: 0.35 },
    { sound: SFX.whoosh, at: REPLAY_AT, volume: 0.4 },
    ...replayLandings.map((at) => ({ sound: KNOCK, at, volume: 0.45 })),
    { sound: BOING, at: FREEZE_AT, volume: 0.5 },
    { sound: SFX.ding, at: FREEZE_AT + 0.1, volume: 0.45 },
    { sound: SFX.whoosh, at: REMATE_AT, volume: 0.3 },
    { sound: SFX.softHit, at: REMATE_AT + 10 / FPS, volume: 0.4 },
    { sound: SFX.pop, at: REMATE_AT + FLY_FRAMES / FPS, volume: 0.5 },
    { sound: KNOCK, at: REMATE_AT + FLY_FRAMES / FPS, volume: 0.55 },
    { sound: SFX.pop, at: SMUG_AT, volume: 0.4 },
    { sound: SFX.pop, at: ASK_AT, volume: 0.4 },
  ],
  end: CTA_AT + 2,
};

cheeseFrames(aryaPausaElVideoProps);
