import { BAR_SECONDS, type AryaTieneRazonProps } from "../arya-shorts/arya-tiene-razon";
import { SFX } from "../template/schema";

/**
 * 42 · ¿Arya tiene razón? (AV-20261209-arya-tiene-razon). Sin voz, en español.
 * Variant of 28/36 (¿Verdad o mito?): Arya votes on each statement with a
 * speech bubble, a 2 s bar asks "¿Arya tiene razón?" and a stamp says whether
 * she got it right. She gets 2 of 4.
 * Statements restate claims approved in 05 ("Finish the whole course, even if
 * your dog seems better", "Need to move a time? Ask your vet first", "Arya
 * spaces the doses for you and reminds you at each one") and 08 ("You can't
 * tell from the mess how much was absorbed… call your vet"). None repeats a
 * card of 28 or 36. No doses, medicine names or instructions.
 * Timing: card 1's bar is 0.2 s in on frame 0 and the card holds 3.5 s; cards
 * 2–4 hold 4.1 s with the bar starting 0.4 s after they land. Remates get
 * 1.6 s, so 20 characters or fewer keeps them at 13/s.
 * Photos (EXIF-rotated, cropped, downscaled; face untouched), none shared with
 * another video of the Dec 5–11 week: photos/arya-1.jpg (sure, chin up;
 * crop 750×611+0+120), original 20260827_120529.jpg (side-eye, doubtful;
 * crop 3000×2441+0+300), original 2023-12-24-233632.jpg (sure, looking up;
 * crop 2400×1953+620+1450) and photos/arya-5.jpg (proud; crop 1024×833+0+40).
 */
const DIR = "videos/arya/av-20261209-arya-tiene-razon";
const TICK = "sfx/tick.mp3";
const KNOCK = "sfx/arya/knock.mp3";
const FIRST_CARD_SECONDS = 3.5;
const CARD_SECONDS = 4.1;
const FIRST_BAR_ELAPSED = 0.2;
const BAR_DELAY = 0.4;

const CARDS = [
  {
    statement: "Ya se ve mejor:\nadiós medicina.",
    vote: "verdad",
    truth: "mito",
    remate: "Termínala completa.",
    photo: `${DIR}/01-segura-cojin.jpg`,
    focus: "50% 50%",
    bubble: { left: 28, top: 28, tail: "bottom-right" },
  },
  {
    statement: "Puedo moverle la hora\nsin preguntar.",
    vote: "mito",
    truth: "mito",
    remate: "Pregúntale a tu vet.",
    photo: `${DIR}/02-duda-sillon.jpg`,
    focus: "50% 50%",
    bubble: { left: 28, top: 28, tail: "bottom-right" },
  },
  {
    statement: "Por el vómito sé\ncuánto absorbió.",
    vote: "verdad",
    truth: "mito",
    remate: "Llama a tu vet.",
    photo: `${DIR}/03-segura-tapete.jpg`,
    focus: "50% 50%",
    bubble: { left: 28, top: 588, tail: "top-right" },
  },
  {
    statement: "La app Arya te recuerda\ncada dosis.",
    vote: "verdad",
    truth: "verdad",
    remate: "¡Obvio! 😏",
    photo: `${DIR}/04-orgullosa.jpg`,
    focus: "50% 50%",
    bubble: { left: 28, top: 588, tail: "top-right" },
  },
] as const;

const TIMED_CARDS = CARDS.map((card, index) => {
  if (index === 0) {
    return { ...card, from: 0, barFrom: -FIRST_BAR_ELAPSED, to: FIRST_CARD_SECONDS };
  }
  const from = FIRST_CARD_SECONDS + (index - 1) * CARD_SECONDS;
  return { ...card, from, barFrom: from + BAR_DELAY, to: from + CARD_SECONDS };
});

const CLOSING_AT = TIMED_CARDS[TIMED_CARDS.length - 1].to;
const CTA_AT = CLOSING_AT + 0.8;

const stampSfx = (isHit: boolean, at: number) =>
  isHit
    ? [
        { sound: KNOCK, at, volume: 0.55 },
        { sound: SFX.ding, at: at + 0.05, volume: 0.4 },
      ]
    : [
        { sound: KNOCK, at, volume: 0.6 },
        { sound: "sfx/arya/boom.mp3", at, volume: 0.28 },
        { sound: SFX.softHit, at, volume: 0.35 },
      ];

export const aryaTieneRazonProps: AryaTieneRazonProps = {
  cards: TIMED_CARDS,
  closing: {
    lines: ["¿Cuántas acertó Arya?\u00A0👇", "Tu veterinario decide."],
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
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.5 },
  sfx: [
    ...TIMED_CARDS.flatMap((card) => [
      ...Array.from({ length: BAR_SECONDS }, (_, second) => card.barFrom + second)
        .filter((at) => at >= 0)
        .map((at) => ({ sound: TICK, at, volume: 0.6 })),
      ...stampSfx(card.vote === card.truth, card.barFrom + BAR_SECONDS),
    ]),
    { sound: TICK, at: 0, volume: 0.6 },
    ...TIMED_CARDS.slice(1).flatMap((card) => [
      { sound: SFX.whoosh, at: card.from - 0.15, volume: 0.2 },
      { sound: SFX.pop, at: card.from + 0.13, volume: 0.3 },
    ]),
    { sound: SFX.pop, at: CLOSING_AT, volume: 0.35 },
  ],
  end: CTA_AT + 2.2,
};
