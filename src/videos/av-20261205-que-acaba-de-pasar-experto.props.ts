import {
  type QueAcabaDePasarProps,
  type QuizRound,
} from "../arya-shorts/que-acaba-de-pasar";
import { SFX } from "../template/schema";

/**
 * 38 · ¿Qué acaba de pasar? · Nivel experto (AV-20261205-que-acaba-de-pasar-experto).
 * Sin voz, en español. Same format as 32 with a "NIVEL EXPERTO" sticker and a
 * bar that shrinks every round: 3 s, 2 s, 1.5 s. Round 1's bar is 0.5 s in on
 * frame 0; rounds 2 and 3 slide in with their options already up and a full
 * bar for a short lead, so the options are read before the short clock starts.
 * The tick speeds up with the bar (every 0.5 s, 0.33 s, 0.25 s).
 * Every option is 14 characters or fewer except the brief's fixed last answer
 * "Escupió la pastilla", which is on screen 2.5 s before its stamp; each
 * punchline reads at 12 characters/s or slower.
 * Photos, cropped to the 816×620 photo frame (no face edits):
 *   01-dormida          sesenta-dias original 2023-12-25-134045.jpg, crop 2600×1976 at x 1432, y 300, 1224×930.
 *   02-calabaza         sesenta-dias original 20260911_112516.jpg (EXIF-rotated), crop 3000×2280 at y 1000, 1224×930.
 *   03-lengua-de-fuera  public/videos/arya/photos/arya-2.jpg (750×1000), crop 750×570 at y 170.
 * The answers are playful fiction about the moment, not health advice.
 */
const DIR = "videos/arya/av-20261205-que-acaba-de-pasar-experto";
const TICK = "sfx/tick.mp3";
const KNOCK = "sfx/arya/knock.mp3";
/** Six ticks per bar, so the clock speeds up as the bar shrinks. */
const TICKS_PER_ROUND = 6;

const ROUNDS = [
  {
    photo: `${DIR}/01-dormida.jpg`,
    focus: "50% 50%",
    options: ["Comió de más", "Vio el frasco", "Fue al parque"],
    answer: "B",
    punchline: "Se hizo la dormida.",
    timerSeconds: 3,
    timerLabel: "⏱️ 3 s",
    from: 0,
    timerFrom: -0.5,
    to: 4.2,
  },
  {
    photo: `${DIR}/02-calabaza.jpg`,
    focus: "50% 50%",
    options: ["Le dio hambre", "Odia Halloween", "Escondió algo"],
    answer: "C",
    punchline: "Era la pastilla.",
    timerSeconds: 2,
    timerLabel: "⏱️ 2 s",
    from: 4.2,
    timerFrom: 5,
    to: 8.5,
  },
  {
    photo: `${DIR}/03-lengua-de-fuera.jpg`,
    focus: "50% 50%",
    options: ["Escupió la pastilla", "Vio un gato", "Le di premio"],
    answer: "A",
    punchline: "Y te sacó la lengua.",
    timerSeconds: 1.5,
    timerLabel: "⏱️ 1.5 s",
    from: 8.5,
    timerFrom: 9.5,
    to: 12.8,
  },
] satisfies (QuizRound & { timerSeconds: number })[];

const CLOSING_AT = ROUNDS[ROUNDS.length - 1].to;
const CTA_AT = CLOSING_AT + 1.6;

function tickCues(round: (typeof ROUNDS)[number]) {
  const stampAt = round.timerFrom + round.timerSeconds;
  const every = round.timerSeconds / TICKS_PER_ROUND;

  return Array.from({ length: TICKS_PER_ROUND }, (_, index) => round.timerFrom + index * every)
    .filter((at) => at >= 0)
    .map((at) => ({
      sound: TICK,
      at,
      volume: at >= stampAt - round.timerSeconds / 3 ? 0.7 : 0.5,
    }));
}

export const aryaQueAcabaDePasarExpertoProps: QueAcabaDePasarProps = {
  question: "¿Qué acaba de pasar?",
  badge: "NIVEL EXPERTO",
  rounds: ROUNDS,
  closing: {
    lines: ["¿Cuántas le atinaste?", "0, 1, 2 o 3 👇"],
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
    ...ROUNDS.flatMap((round) => {
      const stampAt = round.timerFrom + round.timerSeconds;
      return [
        ...tickCues(round),
        { sound: KNOCK, at: stampAt, volume: 0.55 },
        { sound: SFX.ding, at: stampAt + 0.05, volume: 0.4 },
      ];
    }),
    ...ROUNDS.slice(1).map((round) => ({ sound: SFX.whoosh, at: round.from - 0.15, volume: 0.2 })),
    { sound: SFX.pop, at: CLOSING_AT, volume: 0.35 },
  ],
  end: CTA_AT + 2.4,
};
