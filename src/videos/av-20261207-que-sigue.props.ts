import type { QueSigueProps } from "../arya-shorts/que-sigue";
import { SFX } from "../template/schema";

/**
 * 40 · ¿Qué sigue? (AV-20261207-que-sigue). No voice, in Spanish. A
 * complete-the-sequence game with Arya's dose times, then the real app
 * screens that already had the next one scheduled.
 *
 * Stills are 1398 × 2034 screenshots of the Arya dev app in Spanish on the
 * "Arya Duo" simulator (outer panel, 3x), captured 2026-12-04 at 11:57 with
 * demo data: Arya, one daily treatment "Pastilla" (1 pastilla) at 08:00 and
 * 20:00, every dose taken except today's 20:00 (Free tier: one pet, one
 * treatment, daily frequency). The status bar sits on the right edge
 * (x ≥ 1160) and every crop stays left of it.
 * - `02-historial-12h.jpg` (Pastilla › Historial, scrolled): "VIERNES, 4
 *   DICIEMBRE 2026" ≈ 493, today's card 536–878 (20:00 Pendientes row
 *   536–707, 08:00 Tomada 707–878), "JUEVES" ≈ 956, its card 1000–1342 (20:00
 *   and 08:00 taken). Cards span columns 0–1146.
 * - `03-hoy-20h.jpg` (Hoy): "Resumen de hoy" ≈ 60–130, "1 pendiente hoy" with
 *   Arya's avatar ≈ 178–300, "MÁS TARDE" ≈ 515, the row "Pastilla (1
 *   pastilla) · Para Arya · 20:00 · en 8 horas" 559–728, columns 49–1098.
 */
const DIR = "videos/arya/av-20261207-que-sigue";
const TICK = "sfx/tick.mp3";

const TIME_UP_AT = 4.0;
const HISTORY_AT = 6.2;
const HISTORY_RING_AFTER = 0.5;
const TODAY_AT = 8.7;
const TODAY_RING_AFTER = 0.4;
const REACT_AT = 11.2;
const BUBBLE_AT = 11.7;
const CTA_AT = 14.0;

export const aryaQueSigueProps: QueSigueProps = {
  face: `${DIR}/01-arya-pensando.jpg`,
  question: "¿Qué sigue?",
  timerLabel: "Tienes 4 segundos ⏱️",
  sequence: ["8:00", "20:00", "8:00", null],
  options: ["14:00", "20:00", "8:00"],
  answer: 1,
  timeUpAt: TIME_UP_AT,
  reveal: "¡La B: 20:00!",
  revealSub: "Una cada 12 horas",
  shots: [
    {
      from: HISTORY_AT,
      line: "La app ya\nlo sabía 😏",
      still: {
        src: `${DIR}/02-historial-12h.jpg`,
        crop: { left: 0, top: 450, width: 1165, height: 900 },
        ring: { left: 4, top: 538, width: 1140, height: 168 },
      },
      ringAt: HISTORY_RING_AFTER,
    },
    {
      from: TODAY_AT,
      line: "Y te avisa\na las 20:00 🔔",
      still: {
        src: `${DIR}/03-hoy-20h.jpg`,
        crop: { left: 30, top: 30, width: 1090, height: 740 },
        ring: { left: 45, top: 556, width: 1058, height: 175 },
      },
      ringAt: TODAY_RING_AFTER,
    },
  ],
  appNote: "Horario de ejemplo.\nLo decide tu veterinario.",
  reactAt: REACT_AT,
  react: {
    photo: `${DIR}/04-arya-reaccion.jpg`,
    question: "¿Le atinaste? 👇",
    bubble: "Yo sí, obvio 😎",
    bubbleAt: BUBBLE_AT,
    sub: "Comenta A, B o C",
  },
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
  end: 16.5,
  music: { src: "music/arya-store-video-bed.mp3", trimBefore: 0, volume: 0.6 },
  sfx: [
    { sound: SFX.pop, at: 0, volume: 0.25 },
    ...[0.5, 1, 1.5, 2].map((at) => ({ sound: TICK, at, volume: 0.35 })),
    ...[2.5, 3, 3.5].map((at) => ({ sound: TICK, at, volume: 0.6 })),
    { sound: SFX.softHit, at: TIME_UP_AT, volume: 0.4 },
    { sound: SFX.ding, at: TIME_UP_AT + 0.1, volume: 0.35 },
    { sound: SFX.whoosh, at: HISTORY_AT, volume: 0.25 },
    { sound: SFX.pop, at: HISTORY_AT + HISTORY_RING_AFTER, volume: 0.35 },
    { sound: SFX.whoosh, at: TODAY_AT, volume: 0.25 },
    { sound: SFX.ding, at: TODAY_AT + TODAY_RING_AFTER, volume: 0.3 },
    { sound: SFX.whoosh, at: REACT_AT, volume: 0.25 },
    { sound: SFX.pop, at: BUBBLE_AT, volume: 0.35 },
  ],
};
