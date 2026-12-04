import {
  type CloseUpRound,
  GUESS_SECONDS,
  PULL_BACK_SECONDS,
  type QueEsEstoProps,
  STAMP_DELAY_SECONDS,
} from "../arya-shorts/que-es-esto";
import { SFX } from "../template/schema";

/**
 * 41 · ¿Qué es esto? (AV-20261208-que-es-esto). Sin voz, en español.
 * Each round opens on an extreme close-up of a real photo of Arya, three options and a
 * 3 s bar; then the camera pulls back slowly (1.1 s, eased, no snap) to the whole photo,
 * the answer stamps and a punchline lands. Round 1's bar is 0.5 s in on frame 0.
 * Photos are full-resolution, EXIF-rotated sRGB copies of the sesenta-dias originals
 * 2023-11-18-103422.jpg (nose), 2023-10-26-152605.jpg (paw) and 20260911_112516.jpg
 * (plush in her mouth). The close-ups use 660–900 source px across the 816 px panel,
 * so they are drawn at or near native resolution.
 * Punchlines hold about 1.25 s at 17 characters or fewer, under 13.6 characters/s.
 */
const DIR = "videos/arya/av-20261208-que-es-esto";
const TICK = "sfx/tick.mp3";
const KNOCK = "sfx/arya/knock.mp3";
const HOLD_SECONDS = 1;
const ROUND_SECONDS = GUESS_SECONDS + PULL_BACK_SECONDS + HOLD_SECONDS;
const FIRST_TIMER_ELAPSED = 0.5;

const ROUNDS = [
  {
    photo: `${DIR}/01-nariz.jpg`,
    size: { width: 3024, height: 4032 },
    closeUp: { x: 1460, y: 2101, width: 660 },
    full: { x: 0, y: 1000, width: 3024 },
    options: ["¿Un frijol?", "¿La nariz de Arya?", "¿Una aceituna?"],
    answer: "B",
    punchline: "Huele la pastilla 👃",
  },
  {
    photo: `${DIR}/02-pata.jpg`,
    size: { width: 4032, height: 3024 },
    closeUp: { x: 1990, y: 2158, width: 820 },
    full: { x: 176, y: 0, width: 3856 },
    options: ["¿La cola de Arya?", "¿Un trapeador?", "¿La pata de Arya?"],
    answer: "C",
    punchline: "Tomando el sol ☀️",
  },
  {
    photo: `${DIR}/03-peluche.jpg`,
    size: { width: 3000, height: 4000 },
    closeUp: { x: 1880, y: 2287, width: 900 },
    full: { x: 0, y: 1173, width: 3000 },
    options: ["¿El peluche de Arya?", "¿Una peluca?", "¿Una mandarina?"],
    answer: "A",
    punchline: "Y no lo presta 😤",
  },
] satisfies Omit<CloseUpRound, "from" | "timerFrom" | "to">[];

const TIMED_ROUNDS: CloseUpRound[] = ROUNDS.map((round, index) => {
  const timerFrom = index * ROUND_SECONDS - FIRST_TIMER_ELAPSED;
  return {
    ...round,
    from: index === 0 ? 0 : timerFrom,
    timerFrom,
    to: timerFrom + ROUND_SECONDS,
  };
});

const CLOSING_AT = TIMED_ROUNDS[TIMED_ROUNDS.length - 1].to;
const CTA_AT = CLOSING_AT + 1;

export const aryaQueEsEstoProps: QueEsEstoProps = {
  question: "¿Qué es esto? 🔍",
  rounds: TIMED_ROUNDS,
  closing: {
    lines: ["¿Cuántas adivinaste?", "Comenta: 0, 1, 2 o 3 👇"],
    at: CLOSING_AT,
    secondAt: CLOSING_AT + 0.6,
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
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.52 },
  sfx: [
    ...TIMED_ROUNDS.flatMap((round) => {
      const timeUpAt = round.timerFrom + GUESS_SECONDS;
      const stampAt = timeUpAt + STAMP_DELAY_SECONDS;
      return [
        ...Array.from({ length: GUESS_SECONDS * 2 }, (_, half) => round.timerFrom + half / 2)
          .filter((at) => at >= 0)
          .map((at) => ({ sound: TICK, at, volume: at >= timeUpAt - 1 ? 0.7 : 0.5 })),
        { sound: KNOCK, at: timeUpAt, volume: 0.55 },
        { sound: SFX.whoosh, at: timeUpAt + 0.05, volume: 0.16 },
        { sound: SFX.ding, at: stampAt, volume: 0.4 },
      ];
    }),
    ...TIMED_ROUNDS.slice(1).map((round) => ({ sound: SFX.whoosh, at: round.from - 0.15, volume: 0.2 })),
    { sound: SFX.pop, at: CLOSING_AT, volume: 0.35 },
  ],
  end: CTA_AT + 2.2,
};
