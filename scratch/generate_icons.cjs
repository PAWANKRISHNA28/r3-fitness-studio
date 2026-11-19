const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// CRC32 table
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createChunk(type, data) {
  const len = data.length;
  const buf = Buffer.alloc(8 + len + 4);
  buf.writeUInt32BE(len, 0);
  buf.write(type, 4, 4, 'ascii');
  data.copy(buf, 8);
  const typeAndData = buf.subarray(4, 8 + len);
  buf.writeUInt32BE(crc32(typeAndData), 8 + len);
  return buf;
}

function encodePng(width, height, rgbaBuffer) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdr = createChunk('IHDR', ihdrData);

  const raw = Buffer.alloc(height * (1 + width * 4));
  let inPos = 0;
  let outPos = 0;
  for (let y = 0; y < height; y++) {
    raw[outPos++] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      raw[outPos++] = rgbaBuffer[inPos++];
      raw[outPos++] = rgbaBuffer[inPos++];
      raw[outPos++] = rgbaBuffer[inPos++];
      raw[outPos++] = rgbaBuffer[inPos++];
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const idat = createChunk('IDAT', compressed);
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdr, idat, iend]);
}

// Distance helper functions for 2D primitives on a 512x512 coordinate space
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distToArc(px, py, cx, cy, radius, startAngle, endAngle) {
  const angle = Math.atan2(py - cy, px - cx);
  // Normalize angle relative to startAngle
  let diff = angle - startAngle;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  const sweep = endAngle - startAngle;
  if (diff >= 0 && diff <= sweep) {
    const d = Math.hypot(px - cx, py - cy);
    return Math.abs(d - radius);
  }
  // Otherwise distance to endpoints
  const p1x = cx + radius * Math.cos(startAngle);
  const p1y = cy + radius * Math.sin(startAngle);
  const p2x = cx + radius * Math.cos(endAngle);
  const p2y = cy + radius * Math.sin(endAngle);
  return Math.min(Math.hypot(px - p1x, py - p1y), Math.hypot(px - p2x, py - p2y));
}

function distToBox(px, py, x, y, w, h, r = 0) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const extDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const intDist = Math.min(Math.max(qx, qy), 0);
  return extDist + intDist - r;
}

// Evaluates color at coordinate (x, y) in [0, 512] space
function samplePoint(x, y, isMaskable = false) {
  // Check canvas rounded rect boundary (or full square for maskable)
  if (!isMaskable) {
    const boxDist = distToBox(x, y, 4, 4, 504, 504, 108);
    if (boxDist > 0) return [0, 0, 0, 0];
  }

  // Base background: Pitch Black (#000000)
  // Ambient radial glow: Center at (256, 210)
  const glowDist = Math.hypot(x - 256, y - 210);
  const glowNorm = Math.max(0, 1 - glowDist / 270);
  // Color from deep burgundy #6D001A (109, 0, 26) to crimson #8A0021 (138, 0, 33)
  let bgR = Math.round(110 * glowNorm * 0.7);
  let bgG = 0;
  let bgB = Math.round(26 * glowNorm * 0.7);

  // Border: 4px hairline border at inset 10px
  if (!isMaskable) {
    const borderDist = Math.abs(distToBox(x, y, 10, 10, 492, 492, 100));
    if (borderDist < 3.5) {
      const bAlpha = Math.max(0, 1 - borderDist / 3.5);
      bgR = Math.round(bgR * (1 - bAlpha) + 138 * bAlpha);
      bgG = Math.round(bgG * (1 - bAlpha) + 0 * bAlpha);
      bgB = Math.round(bgB * (1 - bAlpha) + 33 * bAlpha);
    }
  }

  // Foreground: "R3" monogram in Pure White (#FFFFFF)
  // Stroke thickness is ~36px (radius 18px from centerline)
  const THICK = 18;

  // 'R' parts
  // 1. Stem: x = 132, y from 145 to 350
  const dRStem = distToSegment(x, y, 132, 145, 132, 350);
  // 2. Top bar: (132, 145) to (195, 145)
  const dRTop = distToSegment(x, y, 132, 145, 195, 145);
  // 3. Middle bar: (132, 245) to (195, 245)
  const dRMid = distToSegment(x, y, 132, 245, 195, 245);
  // 4. Arc loop from angle -PI/2 to PI/2, center (195, 195), radius 50
  const dRArc = distToArc(x, y, 195, 195, 50, -Math.PI / 2, Math.PI / 2);
  // 5. Leg from (190, 245) to (250, 350)
  const dRLeg = distToSegment(x, y, 190, 245, 250, 350);

  const minDistR = Math.min(dRStem, dRTop, dRMid, dRArc, dRLeg);

  // '3' parts
  // 1. Top bar: (285, 145) to (385, 145)
  const d3Top = distToSegment(x, y, 285, 145, 385, 145);
  // 2. Diagonal stroke: (385, 145) to (325, 230)
  const d3Diag = distToSegment(x, y, 385, 145, 325, 230);
  // 3. Bottom arc: center (325, 290), radius 60, angle from -Math.PI*0.6 to Math.PI*0.75
  const d3Arc = distToArc(x, y, 325, 290, 60, -Math.PI * 0.6, Math.PI * 0.75);
  // 4. Small center nub: (310, 230) to (330, 230)
  const d3Nub = distToSegment(x, y, 310, 230, 330, 230);

  const minDist3 = Math.min(d3Top, d3Diag, d3Arc, d3Nub);

  const minDistGlyph = Math.min(minDistR, minDist3);

  // Bottom Dumbbell Accent:
  // Bar: (210, 395) to (302, 395), thick 5 (radius 2.5)
  const dBar = distToSegment(x, y, 205, 395, 307, 395);
  // Left Weight circle at (195, 395), radius 10
  const dLWeight = Math.hypot(x - 195, y - 395);
  // Right Weight circle at (317, 395), radius 10
  const dRWeight = Math.hypot(x - 317, y - 395);

  let r = bgR;
  let g = bgG;
  let b = bgB;
  let a = 255;

  // Render Dumbbell
  if (dBar <= 4) {
    const alpha = Math.max(0, Math.min(1, (4 - dBar) * 2));
    r = Math.round(r * (1 - alpha) + 138 * alpha);
    g = Math.round(g * (1 - alpha) + 0 * alpha);
    b = Math.round(b * (1 - alpha) + 33 * alpha);
  }
  if (dLWeight <= 11) {
    const alpha = Math.max(0, Math.min(1, (11 - dLWeight) * 2));
    const fillR = dLWeight < 7 ? 255 : 109;
    const fillG = dLWeight < 7 ? 153 : 0;
    const fillB = dLWeight < 7 ? 172 : 26;
    r = Math.round(r * (1 - alpha) + fillR * alpha);
    g = Math.round(g * (1 - alpha) + fillG * alpha);
    b = Math.round(b * (1 - alpha) + fillB * alpha);
  }
  if (dRWeight <= 11) {
    const alpha = Math.max(0, Math.min(1, (11 - dRWeight) * 2));
    const fillR = dRWeight < 7 ? 255 : 109;
    const fillG = dRWeight < 7 ? 153 : 0;
    const fillB = dRWeight < 7 ? 172 : 26;
    r = Math.round(r * (1 - alpha) + fillR * alpha);
    g = Math.round(g * (1 - alpha) + fillG * alpha);
    b = Math.round(b * (1 - alpha) + fillB * alpha);
  }

  // Render White Glyph with Anti-Aliasing
  if (minDistGlyph < THICK + 2) {
    const delta = THICK - minDistGlyph;
    const alpha = Math.max(0, Math.min(1, delta + 0.5));
    // Soft outer glow in crimson/rose
    if (alpha < 1) {
      const glowAmt = Math.max(0, 1 - (minDistGlyph - THICK) / 12);
      r = Math.min(255, Math.round(r + 138 * glowAmt * 0.4));
      b = Math.min(255, Math.round(b + 50 * glowAmt * 0.4));
    }
    r = Math.round(r * (1 - alpha) + 255 * alpha);
    g = Math.round(g * (1 - alpha) + 255 * alpha);
    b = Math.round(b * (1 - alpha) + 255 * alpha);
  }

  return [r, g, b, a];
}

function renderImage(size, isMaskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = 512 / size;
  let idx = 0;

  // 2x2 subpixel supersampling for crisp edges
  const subOffsets = [-0.25, 0.25];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let totR = 0, totG = 0, totB = 0, totA = 0;

      for (let sy of subOffsets) {
        for (let sx of subOffsets) {
          const px = (x + 0.5 + sx) * scale;
          const py = (y + 0.5 + sy) * scale;
          const [r, g, b, a] = samplePoint(px, py, isMaskable);
          totR += r;
          totG += g;
          totB += b;
          totA += a;
        }
      }

      buf[idx++] = Math.round(totR / 4);
      buf[idx++] = Math.round(totG / 4);
      buf[idx++] = Math.round(totB / 4);
      buf[idx++] = Math.round(totA / 4);
    }
  }

  return encodePng(size, size, buf);
}

// Generate all target sizes
const publicDir = path.resolve(__dirname, '..', 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

console.log('Rendering 512x512 PNG...');
const png512 = renderImage(512, false);
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), png512);

console.log('Rendering 192x192 PNG...');
const png192 = renderImage(192, false);
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), png192);

console.log('Rendering apple-touch-icon 180x180 PNG...');
const pngApple = renderImage(180, false);
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), pngApple);

console.log('Rendering 512x512 Maskable PNG...');
const pngMaskable = renderImage(512, true);
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), pngMaskable);

console.log('Done generating PNG icons!');
