import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const bgR = 15, bgG = 118, bgB = 110; // #0F766E
  const accentR = 153, accentG = 246, accentB = 228; // #99F6E4
  const padScale = maskable ? 0.68 : 0.84;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const nx = (x / size - 0.5) / padScale;
      const ny = (y / size - 0.5) / padScale;

      let r = bgR, g = bgG, b = bgB, a = 255;

      // Outer subtle ring
      const dist = Math.hypot(nx, ny);
      if (dist > 0.34 && dist < 0.39) {
        r = 255; g = 255; b = 255;
      }

      // Stylized care-loop pulse line in center
      const inPulseBand = Math.abs(nx) < 0.28;
      if (inPulseBand) {
        let targetY = 0;
        if (nx < -0.14) targetY = 0;
        else if (nx < -0.05) targetY = -0.18 * ((nx + 0.14) / 0.09);
        else if (nx < 0.05) targetY = -0.18 + 0.36 * ((nx + 0.05) / 0.10);
        else if (nx < 0.14) targetY = 0.18 - 0.18 * ((nx + 0.05) / 0.09 - 1);
        else targetY = 0;
        if (Math.abs(ny - targetY) < 0.045) {
          r = 255; g = 255; b = 255;
        }
      }

      // Accent node
      if (Math.hypot(nx - 0.24, ny + 0.24) < 0.06) {
        r = accentR; g = accentG; b = accentB;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), renderIconPng(192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), renderIconPng(512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), renderIconPng(512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), renderIconPng(180, false));
console.log('Generated PWA PNG icons in public/');
