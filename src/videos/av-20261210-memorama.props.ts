import {
  answerOf,
  flipTimes,
  type MemoramaProps,
  type MemoramaRound,
  revealAt,
} from "../arya-shorts/memorama";
import { SFX, type Sfx } from "../template/schema";

/**
 * 43 · Memorama de Arya (AV-20261210-memorama). No voice, in Spanish.
 * Six face-up cards with three pairs of real Arya photos, chosen so each pair
 * differs in colour at a glance: pink bed, orange sweater on wood, navy
 * patterned throw. The memorize bar is 0.25 s in on frame 0, so the game is
 * already running. Round 1 (3 s bar) asks for the pink card's pair; round 2
 * (2 s bar) for the navy card's pair, then the orange pair turns over to
 * finish the board. Answers are derived from `LAYOUT`, so they are always
 * right, and both pairs were face-up for the whole memorize window.
 *
 * Photos are crops of the sesenta-dias originals, rotated by EXIF:
 * - 01-cama-rosa.jpg ← 2023-11-14-155432.jpg (crop 2400×1818+1461+543)
 * - 02-sueter-naranja.jpg ← 2024-01-19-102827.jpg (crop 2600×1970+121+1273)
 * - 03-fondo-azul.jpg ← 20260816_211038.jpg (crop 2700×2045+210+578)
 * - 04-bajo-la-silla.jpg ← 2023-10-15-230653.jpg (crop 2400×2890+312+87)
 * card-flip.mp3 is a synthesized paper swish and snap (ffmpeg noise), no
 * third-party audio. The capsule is the generic drawn one: no drug, no dose.
 */
const DIR = "videos/arya/av-20261210-memorama";
const FLIP = `${DIR}/card-flip.mp3`;
const TICK = "sfx/tick.mp3";
const KNOCK = "sfx/arya/knock.mp3";

/** Photo index per slot, row by row: azul rosa / naranja azul / rosa naranja. */
const LAYOUT = [2, 0, 1, 2, 0, 1];

const MEMORIZE = { timerFrom: -0.25, timerSeconds: 3 };

const ROUNDS: MemoramaRound[] = [
  { probe: 1, options: [0, 4, 5], probeAt: 3.45, timerFrom: 3.6, timerSeconds: 3 },
  {
    probe: 3,
    options: [0, 2, 5],
    probeAt: 7.95,
    timerFrom: 8.1,
    timerSeconds: 2,
    rest: [2, 5],
    restAt: 10.45,
  },
];

const [ROUND_1, ROUND_2] = ROUNDS;
const BONUS_AT = 11.4;
const BONUS_FLIP_AT = 12.0;
const BONUS_PHOTO_AT = 12.6;
const CLOSING_AT = 14.0;
const CTA_AT = 14.8;

const timeline = { layout: LAYOUT, memorize: MEMORIZE, rounds: ROUNDS };

function timerTicks(from: number, seconds: number, volume: number): Sfx[] {
  const end = from + seconds;
  return Array.from({ length: seconds * 2 }, (_, half) => from + half / 2)
    .filter((at) => at >= 0)
    .map((at) => ({ sound: TICK, at, volume: at >= end - 1 ? volume + 0.15 : volume }));
}

function revealCues(at: number): Sfx[] {
  return [
    { sound: KNOCK, at, volume: 0.55 },
    { sound: SFX.ding, at: at + 0.05, volume: 0.4 },
  ];
}

export const aryaMemoramaProps: MemoramaProps = {
  photos: [
    { src: `${DIR}/01-cama-rosa.jpg`, focus: "50% 50%" },
    { src: `${DIR}/02-sueter-naranja.jpg`, focus: "50% 45%" },
    { src: `${DIR}/03-fondo-azul.jpg`, focus: "50% 40%" },
  ],
  layout: LAYOUT,
  memorize: MEMORIZE,
  rounds: ROUNDS,
  headlines: [
    { text: "Memoriza las 6 🧠", from: 0, to: ROUND_1.probeAt },
    { text: "¿Dónde está\nsu pareja?", from: ROUND_1.probeAt, to: revealAt(ROUND_1) },
    {
      text: `¡Era la ${answerOf(LAYOUT, ROUND_1)}!`,
      from: revealAt(ROUND_1),
      to: ROUND_2.probeAt,
      tone: "accent",
    },
    { text: "Ronda rápida ⚡\n¿Y su pareja?", from: ROUND_2.probeAt, to: revealAt(ROUND_2) },
    {
      text: `¡Era la ${answerOf(LAYOUT, ROUND_2)}!`,
      from: revealAt(ROUND_2),
      to: BONUS_AT,
      tone: "accent",
    },
    { text: "Carta extra 👀", from: BONUS_AT, to: BONUS_PHOTO_AT },
    { text: "Esa no la quiere 🙈", from: BONUS_PHOTO_AT, to: CLOSING_AT, tone: "accent" },
  ],
  bonus: {
    at: BONUS_AT,
    flipAt: BONUS_FLIP_AT,
    photoAt: BONUS_PHOTO_AT,
    photo: { src: `${DIR}/04-bajo-la-silla.jpg`, focus: "50% 50%" },
  },
  closing: {
    lines: ["¿Cuántas le atinaste?", "0, 1 o 2 👇"],
    at: CLOSING_AT,
    secondAt: CLOSING_AT + 0.5,
  },
  cta: {
    from: CTA_AT,
    logo: "videos/arya/logo.png",
    line1: "",
    line2: "Arya",
    note: "Recordatorio de pastillas\npara mascotas",
    pill: "Enlace en la bio",
    sfx: [{ sound: SFX.softHit, at: 0, volume: 0.3 }],
    revealAt: { line2: CTA_AT + 0.2, note: CTA_AT + 0.45, pill: CTA_AT + 0.7 },
  },
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.5 },
  duckAt: CTA_AT,
  sfx: [
    // Cards that turn together share one cue.
    ...[...new Set(flipTimes(timeline).flat())].map((at) => ({
      sound: FLIP,
      at,
      volume: 0.45,
    })),
    ...timerTicks(MEMORIZE.timerFrom, MEMORIZE.timerSeconds, 0.35),
    ...ROUNDS.flatMap((round) => [
      ...timerTicks(round.timerFrom, round.timerSeconds, 0.5),
      ...revealCues(revealAt(round)),
    ]),
    { sound: SFX.whoosh, at: ROUND_2.probeAt - 0.1, volume: 0.2 },
    { sound: SFX.whoosh, at: BONUS_AT, volume: 0.25 },
    { sound: FLIP, at: BONUS_FLIP_AT, volume: 0.5 },
    { sound: SFX.pop, at: BONUS_FLIP_AT + 0.2, volume: 0.35 },
    { sound: SFX.whoosh, at: BONUS_PHOTO_AT - 0.05, volume: 0.25 },
    { sound: SFX.softHit, at: BONUS_PHOTO_AT + 0.35, volume: 0.35 },
    { sound: SFX.pop, at: CLOSING_AT, volume: 0.35 },
  ],
  end: CTA_AT + 2.4,
};
