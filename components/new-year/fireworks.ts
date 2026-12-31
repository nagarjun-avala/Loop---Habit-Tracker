// The New Year fireworks, drawn on a canvas as a plain function of time: any moment can be drawn, and drawn again.

/** Seconds it starts at, where it opens (parts of the width and height), its size, its colour. */
type Burst = readonly [start: number, x: number, y: number, size: number, colour: number];

const COLOURS = ["#FFD98A", "#9FD3B4", "#FF9F85", "#FFF1CF", "#A9CDF7"];
const SHOWS = {
  /** Around the words in the middle of a wide screen. */
  wide: [[0.1, 0.24, 0.24, 1, 0], [0.75, 0.76, 0.19, 0.85, 1], [1.4, 0.5, 0.13, 1.1, 3], [2.05, 0.12, 0.4, 0.75, 2], [2.5, 0.88, 0.37, 0.85, 0], [3.1, 0.33, 0.15, 1, 4], [3.7, 0.68, 0.25, 1.05, 2]],
  /** Above the words on a phone. */
  tall: [[0.1, 0.28, 0.2, 1, 0], [0.75, 0.74, 0.13, 0.85, 1], [1.4, 0.5, 0.25, 1.05, 3], [2.05, 0.2, 0.12, 0.8, 2], [2.5, 0.8, 0.26, 0.9, 0], [3.1, 0.38, 0.17, 1, 4], [3.7, 0.68, 0.2, 1.05, 2]],
  /** In the right part of the card. */
  card: [[0.1, 0.72, 0.42, 0.8, 0], [0.7, 0.85, 0.4, 1, 1], [1.3, 0.77, 0.5, 0.85, 2]],
} satisfies Record<string, readonly Burst[]>;
export type Show = keyof typeof SHOWS;

/** Seconds: the way up, and from opening to gone. */
const RISE = 0.6;
const LIFE = 1.9;
/** The full-screen show is over. */
export const SHOW_SECONDS = 5.2;
/** The card's show slows down here and stays as a still picture. */
const CARD_STOPS = 1.9;

/** The card's clock for a time since it began: it runs, slows down, and stops with the fireworks open. */
export const cardTime = (t: number) => (t < CARD_STOPS ? t : CARD_STOPS + 0.4 * (1 - Math.exp(-(t - CARD_STOPS) / 0.4)));
export const CARD_SECONDS = CARD_STOPS + 2.5;

/** The same "random" number for the same n, so a spark keeps its place from one picture to the next. */
export const scatter = (n: number) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
const spread = (p: number) => 1 - Math.exp(-4.2 * Math.max(0, p));

export function drawFireworks(canvas: HTMLCanvasElement, show: Show, t: number) {
  const g = canvas.getContext("2d");
  const [w, h] = [canvas.offsetWidth, canvas.offsetHeight];
  if (!g || !w || !h) return;
  const dots = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) {
    canvas.width = Math.round(w * dots);
    canvas.height = Math.round(h * dots);
  }
  g.setTransform(dots, 0, 0, dots, 0, 0);
  g.clearRect(0, 0, w, h);
  g.lineCap = "round";
  const radius = show === "card" ? h * 0.36 : Math.min(150, Math.min(w, h) * 0.24);
  const line = (a: readonly [number, number], b: readonly [number, number]) => {
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  };

  SHOWS[show].forEach(([start, bx, by, size, colour], b) => {
    const [x, y] = [bx * w, by * h];
    const age = t - start;
    if (age < 0) return;
    if (age < RISE) {
      const left = (1 - age / RISE) ** 2;
      const at = y + (h * 0.86 - y) * left;
      g.globalAlpha = 0.8;
      g.strokeStyle = "#FFE9BD";
      g.lineWidth = 2;
      line([x, at + Math.min(26, radius * 0.3) * left + 4], [x, at]);
      return;
    }
    const p = (age - RISE) / LIFE;
    if (p > 1) return;
    const r = radius * size;
    const rings = [[44, 1, COLOURS[colour]], [30, 0.7, COLOURS[colour]], [20, 0.4, COLOURS[(colour + 3) % COLOURS.length]]] as const;
    rings.forEach(([sparks, reach, ink], ring) => {
      g.strokeStyle = ink;
      g.fillStyle = "#FFF8E6";
      g.lineWidth = Math.max(1.3, r * 0.017) * (1 - p * 0.4);
      for (let i = 0; i < sparks; i++) {
        const angle = ((i + scatter(b * 50 + i + ring * 9) * 0.5) / sparks) * 2 * Math.PI;
        const far = r * reach * (0.86 + scatter(b * 31 + i) * 0.2);
        const at = (q: number) => [x + Math.cos(angle) * far * spread(q), y + Math.sin(angle) * far * spread(q) + r * 0.3 * q * q] as const;
        // the old ones glitter: a few sparks at a time are dim, never the whole picture
        const alpha = Math.min(1, (1 - p) * 1.5) * (p < 0.5 || scatter(i + Math.floor(t * 9)) > 0.2 ? 1 : 0.55);
        const tip = at(p);
        g.globalAlpha = alpha * 0.35;
        line(at(p * 0.45 - 0.02), tip);
        g.globalAlpha = alpha;
        line(at(p * 0.75), tip);
        g.beginPath();
        g.arc(...tip, Math.max(1, r * 0.016), 0, 2 * Math.PI);
        g.fill();
      }
    });
  });
  g.globalAlpha = 1;
}
