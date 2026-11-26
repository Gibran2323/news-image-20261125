// The World in One Page — Wednesday, 25 November 2026.
// Pure-code newspaper image: draws the whole 1024x1024 front page with a
// hand-rolled canvas, an embedded 5x7 bitmap font and a tiny PNG encoder.
// No network, no randomness, no clock: the same bytes every run.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER: RGB = [246, 239, 221];
const PAPER2: RGB = [238, 229, 205];
const INK: RGB = [25, 23, 19];
const GREEN: RGB = [20, 83, 45];
const DGREEN: RGB = [12, 58, 30];
const LGREEN: RGB = [46, 125, 70];
const SAGE: RGB = [122, 155, 118];
const GOLD: RGB = [201, 162, 39];
const LGOLD: RGB = [227, 199, 102];
const RED: RGB = [179, 55, 42];
const AMBER: RGB = [217, 119, 6];
const BLUE: RGB = [31, 92, 139];
const SEA: RGB = [44, 95, 124];
const DSEA: RGB = [30, 69, 89];
const SAND: RGB = [217, 197, 143];
const SMOKE: RGB = [90, 90, 88];
const CREAM: RGB = [246, 239, 221];

type RGB = [number, number, number];

// ------------------------------------------------------------------ canvas
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function setPx(x: number, y: number, c: RGB): void {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPx(i, j, c);
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  rect(x, y, t, h, c);
}
function frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++)
      if (i * i + j * j <= r * r) setPx(cx + i, cy + j, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let j = -ry; j <= ry; j++)
    for (let i = -rx; i <= rx; i++)
      if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) setPx(cx + i, cy + j, c);
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const cc = 1 - a - b;
      if (a >= 0 && b >= 0 && cc >= 0) setPx(x, y, c);
    }
  }
}

// ------------------------------------------------------------- 5x7 bitmap
// Each glyph is 7 rows of 5 bits, most significant bit on the left.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x0e, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
  "#": [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  "@": [0x0e, 0x11, 0x17, 0x15, 0x16, 0x10, 0x0e],
  "•": [0, 0x04, 0x0e, 0x0e, 0x0e, 0x04, 0],
  "·": [0, 0, 0, 0, 0x0c, 0x0c, 0],
  "—": [0, 0, 0, 0x1f, 0, 0, 0],
  "[": [0x0e, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0e],
  "]": [0x0e, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0e],
  "<": [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  ">": [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
};

function glyph(ch: string): number[] {
  const g = FONT[ch.toUpperCase()];
  return g ?? FONT[" "]!;
}
function charW(s: number): number {
  return 6 * s;
}
function textW(t: string, s: number): number {
  return t.length * charW(s);
}
function drawChar(x: number, y: number, s: number, c: RGB, ch: string): void {
  const g = glyph(ch);
  for (let r = 0; r < 7; r++) {
    const row = g[r]!;
    for (let col = 0; col < 5; col++) {
      if (row & (1 << (4 - col))) rect(x + col * s, y + r * s, s, s, c);
    }
  }
}
function drawText(x: number, y: number, s: number, c: RGB, t: string): void {
  for (let i = 0; i < t.length; i++) drawChar(x + i * charW(s), y, s, c, t[i]!);
}
function drawTextC(cx: number, y: number, s: number, c: RGB, t: string): void {
  drawText(Math.floor(cx - textW(t, s) / 2), y, s, c, t);
}
function drawTextR(xRight: number, y: number, s: number, c: RGB, t: string): void {
  drawText(xRight - textW(t, s), y, s, c, t);
}
// Word-wrap into at most maxLines lines of maxW px at scale s.
function wrap(t: string, maxW: number, s: number, maxLines: number): string[] {
  const words = t.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textW(trial, s) <= maxW) {
      cur = trial;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}
function para(x: number, y: number, maxW: number, s: number, c: RGB, t: string, maxLines: number, lh: number): number {
  const lines = wrap(t, maxW, s, maxLines);
  lines.forEach((ln, i) => drawText(x, y + i * lh, s, c, ln));
  return lines.length;
}

// ---------------------------------------------------------------- PNG writer
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------- badges
function badge(x: number, y: number, label: string, bg: RGB): number {
  const w = textW(label, 1) + 10;
  rect(x, y, w, 11, bg);
  drawText(x + 5, y + 2, 1, CREAM, label);
  return w;
}

// ------------------------------------------------------------- illustrations
function drawHeroArt(x: number, y: number, w: number, h: number): void {
  // Strait of Hormuz: sea, a narrow channel, two tankers on fire, refinery.
  rect(x, y, w, h, SEA);
  // sky band
  rect(x, y, w, 34, [214, 196, 150]);
  disc(x + 36, y + 18, 10, LGOLD); // low sun
  // distant shore
  rect(x, y + 34, w, 10, SAND);
  // channel of lighter water
  rect(x, y + 44, w, 6, [120, 165, 185]);
  // tanker 1 (left)
  rect(x + 28, y + 78, 150, 26, [35, 35, 38]);
  rect(x + 28, y + 66, 26, 12, [35, 35, 38]);
  rect(x + 150, y + 70, 8, 34, [35, 35, 38]);
  // tanker 2 (right, smaller)
  rect(x + 230, y + 88, 120, 22, [48, 48, 52]);
  rect(x + 230, y + 78, 20, 10, [48, 48, 52]);
  // flames on tanker 1
  tri(x + 70, y + 66, x + 58, y + 40, x + 84, y + 40, [240, 120, 30]);
  tri(x + 74, y + 66, x + 66, y + 48, x + 84, y + 48, [250, 200, 60]);
  tri(x + 120, y + 66, x + 110, y + 46, x + 132, y + 46, [240, 120, 30]);
  // smoke
  disc(x + 72, y + 34, 12, SMOKE);
  disc(x + 86, y + 26, 15, SMOKE);
  disc(x + 102, y + 32, 11, SMOKE);
  disc(x + 122, y + 40, 9, SMOKE);
  // flames on tanker 2
  tri(x + 280, y + 78, x + 270, y + 56, x + 292, y + 56, [240, 120, 30]);
  tri(x + 284, y + 78, x + 276, y + 62, x + 292, y + 62, [250, 200, 60]);
  // refinery on the right shore
  rect(x + 330, y + 118, 14, 46, [35, 35, 38]);
  rect(x + 348, y + 128, 18, 36, [35, 35, 38]);
  rect(x + 370, y + 112, 12, 52, [35, 35, 38]);
  rect(x + 386, y + 134, 22, 30, [35, 35, 38]);
  tri(x + 336, y + 118, x + 328, y + 98, x + 346, y + 98, [240, 120, 30]);
  tri(x + 376, y + 112, x + 368, y + 94, x + 386, y + 94, [250, 200, 60]);
  disc(x + 338, y + 90, 10, SMOKE);
  disc(x + 378, y + 86, 12, SMOKE);
  // waterline reflections
  hline(x + 20, y + 112, 170, [120, 165, 185], 2);
  hline(x + 224, y + 116, 130, [120, 165, 185], 2);
  // labels
  drawText(x + 30, y + 126, 1, CREAM, "STRAIT OF HORMUZ");
  drawText(x + 318, y + 168, 1, CREAM, "RAS TANURA");
  frame(x, y, w, h, INK, 2);
}

function drawGazaArt(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [214, 196, 150]);
  // skyline silhouette
  rect(x + 8, y + h - 52, 18, 52, [60, 60, 58]);
  rect(x + 30, y + h - 70, 16, 70, [60, 60, 58]);
  rect(x + 50, y + h - 44, 20, 44, [60, 60, 58]);
  rect(x + 74, y + h - 60, 14, 60, [60, 60, 58]);
  rect(x + 92, y + h - 38, 20, 38, [60, 60, 58]);
  // windows
  for (let i = 0; i < 4; i++) {
    setPx(x + 14 + i * 4, y + h - 40, LGOLD);
    setPx(x + 36 + i * 3, y + h - 56, LGOLD);
  }
  // starburst over the city
  const cx = x + 60;
  const cy = y + 26;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const x2 = cx + Math.round(Math.cos(ang) * 20);
    const y2 = cy + Math.round(Math.sin(ang) * 20);
    for (let t = 0; t <= 20; t++) {
      setPx(cx + Math.round(((x2 - cx) * t) / 20), cy + Math.round(((y2 - cy) * t) / 20), RED);
    }
  }
  disc(cx, cy, 6, RED);
  frame(x, y, w, h, INK, 2);
}

function drawAirbaseArt(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [200, 214, 190]);
  // runway
  rect(x + 6, y + h - 26, w - 12, 10, [70, 70, 72]);
  for (let i = 0; i < 5; i++) rect(x + 14 + i * 20, y + h - 22, 10, 2, CREAM);
  // plane silhouette (top view): fuselage + wings
  const px0 = x + 30;
  const py = y + 34;
  tri(px0, py - 14, px0 - 8, py + 10, px0 + 8, py + 10, [35, 35, 38]);
  rect(px0 - 26, py - 2, 52, 6, [35, 35, 38]);
  rect(px0 - 10, py + 8, 20, 4, [35, 35, 38]);
  // explosion starburst at the plane
  const cx = px0 + 44;
  const cy = py + 2;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const x2 = cx + Math.round(Math.cos(ang) * 18);
    const y2 = cy + Math.round(Math.sin(ang) * 18);
    for (let t = 0; t <= 18; t++) {
      setPx(cx + Math.round(((x2 - cx) * t) / 18), cy + Math.round(((y2 - cy) * t) / 18), [240, 120, 30]);
    }
  }
  disc(cx, cy, 5, [250, 200, 60]);
  // second plane parked
  rect(x + 76, y + 62, 26, 6, [35, 35, 38]);
  rect(x + 84, y + 56, 10, 18, [35, 35, 38]);
  frame(x, y, w, h, INK, 2);
}

// ------------------------------------------------------------------ content
const HERO_BODY =
  "IRAN'S REVOLUTIONARY GUARDS SAY TWO OIL TANKERS HIT SEA MINES IN THE STRAIT OF HORMUZ OFF OMAN'S KHASAB PORT AND CAUGHT FIRE. THE CREWS, THEY CLAIM, TRIED AN UNAPPROVED ROUTE. NO NAMES, FLAGS OR CASUALTY COUNT WERE GIVEN, AND NO INDEPENDENT CONFIRMATION YET. HOURS LATER, YEMEN'S HOUTHIS SAY THEY ATTACKED SAUDI ARABIA'S RAS TANURA REFINERY, THE KINGDOM'S LARGEST AT 550,000 BARRELS A DAY. SAUDI DEFENCES SHOT DOWN FOUR DRONES. BRENT CRUDE JUMPED 3.5%.";

const GRID: { tag: string; badge: string; badgeBg: RGB; head: string; sum: string }[] = [
  { tag: "TRADE", badge: "REPORTED", badgeBg: AMBER, head: "US TARIFFS HIT 14 PARTNERS", sum: "HIGHEST RATES ON CHINA OVER FACTORY OVERCAPACITY." },
  { tag: "UKRAINE", badge: "OFFICIAL", badgeBg: BLUE, head: "34 NATIONS: STOP THE GAS", sum: "34 COUNTRIES PLUS THE EU CALL ON RUSSIA TO HALT ALLEGED RIOT-CONTROL GAS USE." },
  { tag: "N. KOREA", badge: "REPORTED", badgeBg: AMBER, head: "PYONGYANG EXPELS SWISS ENVOY", sum: "SYLVAIN ASTIER GIVEN 48 HOURS TO LEAVE, PERSONA NON GRATA." },
  { tag: "SPACE", badge: "OFFICIAL", badgeBg: BLUE, head: "SHENZHOU-24 DOCKS", sum: "PAKISTANI ASTRONAUT MUHAMMAD ZEESHAN ALI, FIRST FOREIGNER ABOARD TIANGONG." },
  { tag: "BANGLADESH", badge: "REPORTED", badgeBg: AMBER, head: "GARMENT WAGE UP 36%", sum: "MINIMUM WAGE RISES TO $139 AFTER PROTESTS." },
  { tag: "EGYPT", badge: "REPORTED", badgeBg: AMBER, head: "CAIRO TANKER FIRE KILLS 31", sum: "FUEL TANKER OVERTURNS AND CATCHES FIRE ON A HIGHWAY." },
  { tag: "UKRAINE", badge: "REPORTED", badgeBg: AMBER, head: "ODESA ATTACK KILLS 2", sum: "RUSSIAN ATTACK ON THE PORT CITY KILLS TWO PEOPLE." },
  { tag: "SUDAN", badge: "REPORTED", badgeBg: AMBER, head: "RSF DRONE KILLS 19", sum: "DRONE ATTACK KILLS 19 CIVILIANS IN SUDAN." },
  { tag: "CLIMATE", badge: "REPORTED", badgeBg: AMBER, head: "POPE WARNS ON COP31", sum: "POPE LEO XIV VOICES CONCERN OVER THE TALKS' FAILURE." },
  { tag: "PACIFIC", badge: "OFFICIAL", badgeBg: BLUE, head: "SOLOMONS SECURITY PACT", sum: "AUSTRALIA-SOLOMONS TREATY BARS ANY FOREIGN MILITARY BASE." },
  { tag: "RUSSIA", badge: "REPORTED", badgeBg: AMBER, head: "MURMANSK GOVERNOR HELD", sum: "GOVERNOR IN PRE-TRIAL DETENTION FOR TWO MONTHS IN A CORRUPTION CASE." },
  { tag: "USA", badge: "REPORTED", badgeBg: AMBER, head: "CIA, ODNI BREACHED", sum: "CYBERSECURITY BREACH HITS SOME UNCLASSIFIED INFORMATION." },
];

const BRIEFS: { n: number; t: string }[] = [
  { n: 1, t: "US TO CAP INDIA TARIFF AT 17% IF A DEAL IS REACHED, 25% IF NOT" },
  { n: 2, t: "SPAIN'S DE COS SET TO BE NOMINATED AS NEXT ECB CHIEF" },
  { n: 3, t: "KRASNODAR REFINERY ON FIRE AFTER DRONE ATTACK" },
  { n: 4, t: "GERMAN COURT REJECTS AFD-LINKED GUN PERMIT REVOCALS" },
  { n: 5, t: "EMBRAER WARNS US TARIFFS WILL INFLATE AIR FARES" },
  { n: 6, t: "GUINEA BACKS WEALTH FUND FUELLED BY SIMANDOU" },
  { n: 7, t: "GERMAN POLICE ARREST TWO OVER COLOGNE SYNAGOGUE PLOT" },
  { n: 8, t: "FCC LETS SPACEX DEPLOY UP TO 1 MILLION SATELLITES" },
  { n: 9, t: "DURAN DURAN GUITARIST ANDY TAYLOR DIES AT 65" },
  { n: 10, t: "JANNIK SINNER HAS KNEE SURGERY, OUT FOR A LONG SPELL" },
];

// Dot positions on the map panel (panel-local coords, x 0..476, y 0..128).
const DOTS: { n: number; x: number; y: number }[] = [
  { n: 1, x: 375, y: 62 },
  { n: 2, x: 240, y: 46 },
  { n: 3, x: 300, y: 26 },
  { n: 4, x: 258, y: 20 },
  { n: 5, x: 150, y: 88 },
  { n: 6, x: 243, y: 66 },
  { n: 7, x: 272, y: 28 },
  { n: 8, x: 78, y: 30 },
  { n: 9, x: 232, y: 24 },
  { n: 10, x: 270, y: 46 },
];

const CLOCK: { when: string; what: string }[] = [
  { when: "FIRST", what: "HORMUZ MINES: TWO TANKERS HIT" },
  { when: "THEN", what: "BRENT CRUDE JUMPS 3.5%" },
  { when: "THEN", what: "SAVASLEYKA AIR BASE STRUCK" },
  { when: "THEN", what: "CAIRO TANKER FIRE KILLS 31" },
  { when: "LATER", what: "RAS TANURA CLAIM: DRONES DOWN" },
  { when: "LATE", what: "KYIV HIT: SHOPPING CENTRE" },
];

const NUMBERS: { n: string; label: string }[] = [
  { n: "+3.5%", label: "BRENT CRUDE" },
  { n: "2", label: "TANKERS HIT" },
  { n: "550,000", label: "BARRELS A DAY" },
  { n: "31", label: "KILLED IN CAIRO" },
  { n: "19", label: "KILLED IN SUDAN" },
  { n: "34", label: "NATIONS CALL ON RUSSIA" },
  { n: "1M", label: "SATELLITES OK'D" },
];

// ------------------------------------------------------------------- layout
fill(PAPER);
const MX = 24; // margin
const CW = W - 2 * MX; // 976 content width

// Outer double gold frame.
frame(10, 10, W - 20, H - 20, GOLD, 2);
frame(16, 16, W - 32, H - 32, GOLD, 1);

// --- masthead: deep forest green band ----------------------------- y 24..118
rect(MX, 24, CW, 94, GREEN);
rect(MX, 24, CW, 3, GOLD);
rect(MX, 115, CW, 3, GOLD);
drawTextC(MX + CW / 2, 36, 5, CREAM, "THE WORLD IN ONE PAGE");
drawTextC(MX + CW / 2, 78, 2, LGOLD, "WEDNESDAY, 25 NOVEMBER 2026");
drawTextC(MX + CW / 2, 100, 1, CREAM, "ONE DAY - ONE PAGE - EVERY STORY THAT MATTERED");
drawText(MX + 10, 100, 1, LGOLD, "VOL. 1");
drawTextR(MX + CW - 10, 100, 1, LGOLD, "NO. 25");

// --- hero --------------------------------------------------------- y 128..352
const HY = 128;
const HH = 258;
rect(MX, HY, CW, HH, PAPER2);
frame(MX, HY, CW, HH, INK, 1);
drawText(MX + 14, HY + 10, 1, LGREEN, "MIDDLE EAST - ENERGY & SECURITY");
badge(MX + 430, HY + 8, "CLAIM", RED);
drawText(MX + 14, HY + 22, 3, INK, "MINES IN THE STRAIT,");
drawText(MX + 14, HY + 44, 3, INK, "FIRE AT THE REFINERY");
para(MX + 14, HY + 70, 520, 2, INK, HERO_BODY, 12, 15);
drawHeroArt(MX + 556, HY + 10, 406, 238);

// --- featured row ------------------------------------------------- y 362..480
const FY = 396;
const FH = 112;
const FW = Math.floor((CW - 12) / 2); // 482
function featured(x: number, kicker: string, head: string, body: string, art: (x: number, y: number, w: number, h: number) => void, badgeLabel: string): void {
  rect(x, FY, FW, FH, PAPER2);
  frame(x, FY, FW, FH, INK, 1);
  art(x + 10, FY + 10, 116, FH - 20);
  const tx = x + 136;
  drawText(tx, FY + 10, 1, LGREEN, kicker);
  badge(x + FW - 78, FY + 8, badgeLabel, AMBER);
  const hl = wrap(head, FW - 146, 2, 2);
  hl.forEach((ln, i) => drawText(tx, FY + 24 + i * 15, 2, INK, ln));
  para(tx, FY + 58, FW - 146, 1, INK, body, 5, 10);
}
featured(
  MX,
  "GAZA",
  "ISRAEL KILLS HAMAS SECURITY CHIEF",
  "ISRAEL KILLS MOHAMMAD ABUELOUF, HEAD OF HAMAS'S INTERNAL SECURITY SERVICE, IN GAZA.",
  drawGazaArt,
  "REPORTED",
);
featured(
  MX + FW + 12,
  "UKRAINE - RUSSIA",
  "UKRAINE HITS RUSSIAN AIR BASE",
  "UKRAINIAN FORCES STRIKE THE SAVASLEYKA AIR BASE INSIDE RUSSIA, DAMAGING FIVE PLANES USED TO LAUNCH MISSILES AND BOMBS. LATE ON WEDNESDAY, RUSSIAN BALLISTIC MISSILES HIT KYIV, STRIKING A SHOPPING CENTRE AND TWO OTHER BUILDINGS.",
  drawAirbaseArt,
  "REPORTED",
);

// --- 12-story grid ------------------------------------------------ y 490..668
const GY = 518;
const GH = 196;
const COLS = 4;
const ROWS = 3;
const colW = Math.floor((CW - (COLS - 1) * 8) / COLS); // 238
const rowH = Math.floor((GH - (ROWS - 1) * 6) / ROWS); // 61
GRID.forEach((g, i) => {
  const cx = MX + (i % COLS) * (colW + 8);
  const cy = GY + Math.floor(i / COLS) * (rowH + 6);
  rect(cx, cy, colW, rowH, PAPER2);
  frame(cx, cy, colW, rowH, INK, 1);
  drawText(cx + 6, cy + 3, 1, LGREEN, g.tag);
  drawTextR(cx + colW - 6, cy + 3, 1, g.badgeBg, g.badge);
  const hl = wrap(g.head, colW - 12, 2, 2);
  hl.forEach((ln, j) => drawText(cx + 6, cy + 12 + j * 15, 2, INK, ln));
  para(cx + 6, cy + 43, colW - 12, 1, INK, g.sum, 2, 8);
});

// --- by the clock -------------------------------------------------- y 678..742
const CY = 724;
const CH = 54;
rect(MX, CY, CW, CH, DGREEN);
drawText(MX + 12, CY + 4, 2, LGOLD, "BY THE CLOCK - THE DAY UNFOLDS, IN ORDER");
const slotW = Math.floor((CW - 24) / CLOCK.length); // 158
CLOCK.forEach((c, i) => {
  const sx = MX + 12 + i * slotW;
  if (i > 0) drawText(sx - 12, CY + 32, 2, LGOLD, ">");
  drawText(sx, CY + 22, 1, LGOLD, c.when);
  const wl = wrap(c.what, slotW - 14, 1, 2);
  wl.forEach((ln, j) => drawText(sx, CY + 32 + j * 9, 1, CREAM, ln));
});

// --- map + briefs -------------------------------------------------- y 752..880
const MY = 788;
const MH = 122;
const mapW = 476;
rect(MX, MY, mapW, MH, PAPER2);
frame(MX, MY, mapW, MH, INK, 1);
drawText(MX + 10, MY + 6, 1, LGREEN, "WHERE IT HAPPENED");
// graticule
for (let gx = MX + 40; gx < MX + mapW; gx += 44) vline(gx, MY + 20, MH - 26, [210, 200, 170], 1);
for (let gy = MY + 40; gy < MY + MH; gy += 28) hline(MX + 6, gy, mapW - 12, [210, 200, 170], 1);
// stylised continents (sage blobs)
ellipse(MX + 95, MY + 52, 58, 26, SAGE); // N America
ellipse(MX + 78, MY + 44, 30, 18, SAGE);
ellipse(MX + 150, MY + 92, 26, 30, SAGE); // S America
ellipse(MX + 268, MY + 38, 34, 12, SAGE); // Europe
ellipse(MX + 272, MY + 76, 26, 30, SAGE); // Africa
ellipse(MX + 380, MY + 52, 78, 30, SAGE); // Asia
ellipse(MX + 345, MY + 44, 40, 18, SAGE);
ellipse(MX + 420, MY + 104, 26, 12, SAGE); // Australia
// numbered dots
DOTS.forEach((d) => {
  const dx = MX + d.x;
  const dy = MY + d.y;
  disc(dx, dy, 6, RED);
  frame(dx - 6, dy - 6, 12, 12, CREAM, 1);
  drawText(dx - (d.n < 10 ? 2 : 5), dy - 3, 1, CREAM, String(d.n));
});
// briefs panel
const bx = MX + mapW + 12;
const bw = CW - mapW - 12; // 488
rect(bx, MY, bw, MH, PAPER2);
frame(bx, MY, bw, MH, INK, 1);
drawText(bx + 10, MY + 5, 1, LGREEN, "IN BRIEF - THE REST OF THE DAY");
const bColW = Math.floor((bw - 30) / 2); // 229
BRIEFS.forEach((b, i) => {
  const col = Math.floor(i / 5);
  const row = i % 5;
  const x0 = bx + 10 + col * (bColW + 10);
  const y0 = MY + 20 + row * 20;
  drawText(x0, y0, 1, RED, String(b.n));
  const bl = wrap(b.t, bColW - 14, 1, 2);
  bl.forEach((ln, j) => drawText(x0 + 12, y0 + j * 9, 1, INK, ln));
});

// --- the day in numbers ------------------------------------------- y 890..938
const NY = 920;
const NH = 42;
rect(MX, NY, CW, NH, PAPER2);
frame(MX, NY, CW, NH, INK, 1);
const numW = Math.floor(CW / NUMBERS.length); // 139
NUMBERS.forEach((n, i) => {
  const nx = MX + i * numW;
  if (i > 0) vline(nx, NY + 5, NH - 12, GOLD, 1);
  drawTextC(nx + numW / 2, NY + 5, 3, GREEN, n.n);
  drawTextC(nx + numW / 2, NY + 29, 1, INK, n.label);
});

// --- footer: how we checked + date check -------------------------- y 946..1000
const FYY = 966;
drawText(MX, FYY, 1, INK, "HOW WE CHECKED:");
let lx = MX + textW("HOW WE CHECKED: ", 1);
const legend: [string, RGB][] = [
  ["CONFIRMED - SEEN BY MULTIPLE SOURCES", LGREEN],
  ["OFFICIAL - GOVERNMENT OR AGENCY", BLUE],
  ["REPORTED - NEWS WIRES", AMBER],
  ["CLAIM - ONE SIDE ONLY", RED],
];
legend.forEach(([label, c], i) => {
  rect(lx, FYY + 1, 8, 6, c);
  lx += 11;
  drawText(lx, FYY, 1, INK, label);
  lx += textW(label, 1) + 16;
});
hline(MX, FYY + 14, CW, GOLD, 1);
drawText(MX, FYY + 20, 1, RED, "NOT TODAY - LEFT OUT, THEY HAPPENED ON ANOTHER DAY:");
para(
  MX,
  FYY + 31,
  CW,
  1,
  INK,
  "COP31 COLLAPSE (22 NOV) - MERKURY SUNK (23 NOV) - NVIDIA REINSTATES HUANG, +31% (23 NOV) - COLOMBIA CAR BOMB, 23 HURT (23 NOV) - MEGASPEED BLACKLIST (23 NOV) - PIF TOWER STRIKE, 11 WOUNDED (24 NOV) - HUAWEI CONVICTED (24 NOV)",
  2,
  9,
);

// -------------------------------------------------------------------- write
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, "entry.png"), png);
