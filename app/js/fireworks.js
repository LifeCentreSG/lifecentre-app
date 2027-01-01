// New Year: pixel fireworks behind Home's greeting each time the app is opened or refreshed, and one of them is the year.
// They sit under the page (in .bg), so nothing is covered and taps are never caught. They stop by themselves after UNTIL,
// and people who ask their phone for less motion do not see them. Off in tests and development unless ?fireworks is added.
import { h } from './util.js';

export const YEAR = '2027';
export const FROM = Date.parse('2027-01-01T00:00:00+08:00');
export const UNTIL = Date.parse('2027-01-16T00:00:00+08:00'); // the last day is 15 January
export const inSeason = (now = Date.now()) => now >= FROM && now < UNTIL;

const CELL = 4;       // once a shell is open its sparks rest on this grid, which is what makes them look like pixels
const OPEN_MS = 900;  // how long a shell takes to open
const RISE_MS = 520;  // the spark that climbs before it
const FADE_MS = 1500; // how long its sparks take to drift down and go out
// Each shell runs from one colour at its heart (or on its left) to another.
const GOLD = ['#FFF04A', '#FF9500'], FLAME = ['#FFC400', '#FF2D55'], PINK = ['#FF8AE2', '#FF1493'], SKY = ['#6FF3FF', '#1E9BFF'], MINT = ['#D4FF4F', '#00F08A'], VIOLET = ['#FF8CFF', '#8F5BFF'];
const YEAR_COLORS = ['#FFF04A', '#FFB300', '#FF6A3D', '#FF3D8B'];

const DIGITS = {
  0: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  2: ['11110', '00011', '00011', '01110', '11000', '11000', '11111'],
  7: ['11111', '00011', '00011', '00110', '00110', '01100', '01100'],
};

// Each shape is a list of [x, y] places around its middle, counted in grid cells.
const unique = (points) => [...new Map(points.map(([x, y]) => [Math.round(x), Math.round(y)]).map((p) => [p.join(), p])).values()];
export const ring = (r) => unique(Array.from({ length: Math.ceil(r * 14) }, (_, i) => { const a = i / (r * 14) * Math.PI * 2; const d = r - (i % 2); return [Math.cos(a) * d, Math.sin(a) * d]; }));
export function star(r) {
  const tip = (i) => { const a = -Math.PI / 2 + i * Math.PI / 5; const d = i % 2 ? r * 0.52 : r; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const points = [];
  for (let i = 0; i < 10; i++) { const [a, b] = [tip(i), tip(i + 1)]; for (let k = 0; k <= r; k++) points.push([a[0] + (b[0] - a[0]) * k / r, a[1] + (b[1] - a[1]) * k / r]); }
  return unique(points);
}
export const rays = (r) => unique(Array.from({ length: 12 }, (_, i) => i * Math.PI / 6).flatMap((a) => [0.45, 0.62, 0.8, 1].map((d) => [Math.cos(a) * r * d, Math.sin(a) * r * d])));
export function word(text, scale = 2) {
  const wide = (text.length * 6 - 1) * scale;
  const points = [];
  [...text].forEach((digit, n) => DIGITS[digit].forEach((row, y) => [...row].forEach((on, x) => {
    if (on === '1') for (let i = 0; i < scale * scale; i++) points.push([(n * 6 + x) * scale + i % scale - wide / 2, y * scale + Math.floor(i / scale) - 3.5 * scale]);
  })));
  return points;
}

// The show: when each shell opens (ms), where (across and down, as a share of the sky), its shape, colour and how long it holds.
export const SHOW = [
  { at: 520, x: 0.8, y: 0.46, shape: [...star(9), ...star(4)], colors: SKY, hold: 150 },
  { at: 900, x: 0.52, y: 0.36, shape: [...ring(11), ...ring(6)], colors: PINK, hold: 150 },
  { at: 1300, x: 0.84, y: 0.17, shape: rays(11), colors: GOLD, hold: 50 },
  { at: 2000, year: true, colors: YEAR_COLORS, hold: 2700 },
  { at: 2400, x: 0.64, y: 0.52, shape: [...ring(8), ...ring(4)], colors: MINT, hold: 150 },
  { at: 2900, x: 0.88, y: 0.34, shape: [...star(10), ...star(5)], colors: FLAME, hold: 150 },
  { at: 3500, x: 0.5, y: 0.62, shape: rays(9), colors: VIOLET, hold: 50 },
  { at: 3900, x: 0.72, y: 0.38, shape: [...ring(10), ...rays(6)], colors: SKY, hold: 150 },
  { at: 4700, x: 0.87, y: 0.56, shape: [...star(9), ...star(4)], colors: MINT, hold: 150 },
  { at: 5900, x: 0.78, y: 0.34, shape: [...star(11), ...star(5)], colors: PINK, hold: 150 },
  { at: 6150, x: 0.5, y: 0.42, shape: [...ring(12), ...rays(7)], colors: GOLD, hold: 150 },
  { at: 6450, x: 0.24, y: 0.24, shape: [...ring(9), ...star(6)], colors: VIOLET, hold: 150 },
];
export const SHOW_MS = Math.max(...SHOW.map((s) => s.at + OPEN_MS + s.hold + FADE_MS));

const SHADES = 8; // steps between a shell's colours
const clamp = (n) => Math.max(0, Math.min(1, n));
const easeOut = (n) => 1 - (1 - n) ** 4;
function mix(colors, k) {
  const at = clamp(k) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(at));
  const part = (color, n) => parseInt(color.slice(1 + n * 2, 3 + n * 2), 16);
  return `rgb(${[0, 1, 2].map((n) => Math.round(part(colors[i], n) + (part(colors[i + 1], n) - part(colors[i], n)) * (at - i))).join()})`;
}

const params = new URLSearchParams(globalThis.location?.search ?? '');
const ON = !params.has('emulator') || params.has('fireworks');

// Where the year goes: the top left, beside the bell. Nothing is ever written there, whoever is signed in and whatever is under the greeting.
export function yearPlace(root = document.querySelector('.bg')) {
  const edge = root.getBoundingClientRect();
  const bell = document.querySelector('.greeting .round-btn')?.getBoundingClientRect();
  const words = document.querySelector('.greeting .hello')?.getBoundingClientRect();
  const cell = Math.min(5, ((bell ? bell.left - edge.left : edge.width - 126) - 32) / 46);
  return { cell, x: 20 + 23 * cell, y: (words ? words.top - edge.top : 106) - 12 - 7 * cell };
}

export function startFireworks({ root = document.querySelector('.bg'), now = Date.now() } = {}) {
  if (!root || !ON || !inSeason(now) || document.body.dataset.route !== 'home' || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const canvas = h('canvas', { class: 'bg-fireworks', 'aria-hidden': 'true' });
  root.append(canvas);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = width * ratio; canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);

  const shells = SHOW.map((s) => ({ ...s, ...(s.year ? { shape: word(YEAR) } : { cell: CELL, x: s.x * width, y: s.y * height }), sparks: null }));

  // A spark is a small square with a soft glow of its own colour. Each colour is painted once and then stamped, which is quick.
  const stamps = new Map();
  function stamp(color) {
    if (!stamps.has(color)) {
      const size = 16 * ratio;
      const tile = h('canvas', { width: size, height: size });
      const c = tile.getContext('2d');
      const glow = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      glow.addColorStop(0, color.replace('rgb(', 'rgba(').replace(')', ',0.5)'));
      glow.addColorStop(1, color.replace('rgb(', 'rgba(').replace(')', ',0)'));
      c.fillStyle = glow; c.fillRect(0, 0, size, size);
      c.fillStyle = color; c.beginPath(); c.roundRect?.(size * 0.28, size * 0.28, size * 0.44, size * 0.44, size * 0.06); if (!c.roundRect) c.rect(size * 0.28, size * 0.28, size * 0.44, size * 0.44); c.fill();
      stamps.set(color, tile);
    }
    return stamps.get(color);
  }
  const WHITE = 'rgb(255,255,255)';
  // `side` is the width of the square itself: the glow reaches past it.
  const spark = (color, x, y, side, alpha) => { const w = side / 0.44; ctx.globalAlpha = alpha; ctx.drawImage(stamp(color), x - w / 2, y - w / 2, w, w); };

  function prepare(shell) {
    if (shell.year) Object.assign(shell, yearPlace(root));
    const far = Math.max(...shell.shape.map(([x, y]) => Math.hypot(x, y)));
    shell.sparks = shell.shape.map(([x, y]) => {
      const reach = Math.hypot(x, y) / far;
      const k = shell.year ? (x + far) / (far * 2) : reach;
      return {
        x: x * shell.cell, y: y * shell.cell, reach, color: mix(shell.colors, Math.round(k * SHADES) / SHADES),
        late: Math.random() * 0.14, life: 0.55 + Math.random() * 0.45, dx: (Math.random() - 0.5) * 30, drop: 46 + Math.random() * 44,
        twinkle: Math.random() * 6.3,
      };
    });
  }

  function draw(shell, t) {
    if (t < -RISE_MS) return;
    if (!shell.sparks) prepare(shell);
    const { x, y, cell, year } = shell;
    if (t < 0) { // climbing, slowing down as it gets there, with a tail
      for (let i = 0; i < 9; i++) {
        const k = (t - i * 16) / RISE_MS + 1;
        if (k > 0) spark(i ? mix(shell.colors, 0) : WHITE, x + Math.sin(k * 5) * 2, y + (1 - k) ** 2 * 150, (cell - 1) * (1 - i * 0.08), clamp(k * 4) * (1 - i / 9));
      }
      return;
    }
    if (t < 420) { // a soft bloom of light as it opens
      const r = (year ? 120 : 60) * easeOut(t / 420);
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, r + 1);
      bloom.addColorStop(0, '#fff'); bloom.addColorStop(0.3, mix(shell.colors, 0.3).replace('rgb(', 'rgba(').replace(')', ',0.7)')); bloom.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.55 * (1 - t / 420) ** 1.5; ctx.fillStyle = bloom; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const fall = Math.max(0, (t - OPEN_MS - shell.hold) / FADE_MS);
    for (const s of shell.sparks) {
      const left = 1 - fall / s.life;
      if (left <= 0) continue;
      const open = easeOut(clamp((t / OPEN_MS - s.late) / (1 - s.late)));
      const spread = open + (1 - (1 - fall) ** 2) * (year ? 0.1 : 0.28);
      const px = x + s.x * spread + s.dx * fall * fall;
      const py = y + s.y * spread + s.drop * fall * fall;
      const fade = Math.min(1, left * 1.7);
      if (open < 0.94) { // still flying out: a short streak behind it
        const back = Math.max(0, open - 0.1);
        spark(s.color, x + s.x * back, y + s.y * back, (cell - 1) * 0.7, 0.35);
      }
      spark(s.color, px, py, (cell - 0.6) * (0.55 + 0.45 * fade), fade);
      // Light runs across the year while it stays up; the other shells glitter as they fall.
      const shine = year ? clamp(1 - Math.abs(((t - 700) % 1500) / 1500 * 1.5 - 0.25 - (s.x / cell + 23) / 46) * 7) * clamp((t - 700) / 200) * 0.85 : Math.max(0, Math.sin(t / 130 + s.twinkle)) ** 4 * 0.7;
      if (shine > 0.02) spark(WHITE, px, py, (cell - 0.6) * (0.5 + 0.4 * fade), shine * fade);
    }
  }

  let t = 0;
  let last = 0;
  let frame = 0;
  const stop = () => { cancelAnimationFrame(frame); canvas.remove(); };
  function tick(time) {
    if (document.body.dataset.route !== 'home') { stop(); return; }
    ctx.clearRect(0, 0, width, height);
    if (document.querySelector('.pu-layer')) t = 0; // the launch pop-up is in front: wait, then start from the beginning
    else {
      if (last) t += Math.min(50, Math.max(0, time - last)); // if the phone is busy for a moment the show waits for it rather than jumping
      if (t > SHOW_MS) { stop(); return; }
      for (const shell of shells) if (t < shell.at + OPEN_MS + shell.hold + FADE_MS) draw(shell, t - shell.at);
      ctx.globalAlpha = 1;
    }
    last = time;
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return stop;
}
